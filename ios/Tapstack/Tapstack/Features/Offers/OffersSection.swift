//
//  OffersSection.swift
//  Tapstack
//

import SwiftUI
import Supabase

// an offer on one of your cards: buy 1 get 1, % off, $ off, free add-on, special price
struct CardOffer: Decodable, Identifiable {
    let id: UUID
    let name: String
    let kind: String
    let item: String?
    let free_item: String?
    let value: Double?
    let min_spend: Double?
    let ends_at: Date
    let days_of_week: [Int]?
    let start_time: String?
    let end_time: String?
    let limit_kind: String
    let limit_n: Int?
    let require_code: Bool

    // the big thing on the coupon stub
    var stub: String {
        switch kind {
        case "bogo": return "1+1"
        case "percent": return "\(Int(value ?? 0))%"
        case "amount", "price": return money(value ?? 0)
        default: return "FREE"
        }
    }

    // "Tue, Wed, Thu · 2:00–5:00 PM · ends Dec 20"
    var when: String {
        let names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        var parts: [String] = []
        if let d = days_of_week, !d.isEmpty, d.count < 7 { parts.append(d.sorted().map { names[$0 - 1] }.joined(separator: ", ")) }
        if let s = start_time, let e = end_time { parts.append("\(clock(s))–\(clock(e))") }
        parts.append("ends \(ends_at.formatted(.dateTime.month(.abbreviated).day()))")
        return parts.joined(separator: " · ")
    }

    var limit: String {
        switch limit_kind {
        case "once": return "1 per person"
        case "weekly": return "\(limit_n ?? 1) a week"
        case "first": return "first \(limit_n ?? 50)"
        default: return "any visit"
        }
    }

    private func money(_ n: Double) -> String { n == n.rounded() ? "$\(Int(n))" : String(format: "$%.2f", n) }
    private func clock(_ hhmm: String) -> String {
        let p = hhmm.split(separator: ":").compactMap { Int($0) }
        guard p.count >= 2 else { return hhmm }
        let h = p[0] % 12 == 0 ? 12 : p[0] % 12
        return p[1] == 0 ? "\(h) \(p[0] < 12 ? "AM" : "PM")" : String(format: "%d:%02d %@", h, p[1], p[0] < 12 ? "AM" : "PM")
    }
}

// shows the offers on a card as coupons. tap one to get a code for staff (if the shop asks for it)
struct OffersSection: View {
    let membershipID: UUID
    let shopName: String
    @State private var offers: [CardOffer] = []
    @State private var showing: CardOffer?

    var body: some View {
        // always a real view (even with no offers yet), otherwise .task never runs and nothing loads
        VStack(alignment: .leading, spacing: 10) {
            if !offers.isEmpty {
                Text("Offers").font(.headline).foregroundStyle(Theme.navy)
                ForEach(offers) { offer in
                    Button { showing = offer } label: { coupon(offer) }
                        .buttonStyle(.plain)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .task { await load() }
        .sheet(item: $showing, onDismiss: { Task { await load() } }) { offer in
            OfferCodeSheet(offer: offer, membershipID: membershipID, shopName: shopName)
        }
    }

    private func coupon(_ o: CardOffer) -> some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 4) {
                Text("\(shopName.uppercased()) · OFFER").font(.caption2.weight(.heavy)).tracking(1)
                Text(o.name).font(.headline.weight(.black)).multilineTextAlignment(.leading)
                Text(o.when).font(.caption)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)

            // dashed tear line
            Line()
                .stroke(style: StrokeStyle(lineWidth: 1.5, dash: [4, 4]))
                .frame(width: 1)
                .padding(.vertical, 10)
                .foregroundStyle(Theme.accent.opacity(0.4))

            VStack(spacing: 4) {
                Text(o.stub).font(.title2.weight(.black))
                Text(o.limit.uppercased()).font(.system(size: 9, weight: .heavy)).multilineTextAlignment(.center)
            }
            .frame(width: 84)
            .padding(.vertical, 10)
        }
        // only as tall as its text. without this the row tries to fill the whole scroll view
        .fixedSize(horizontal: false, vertical: true)
        .foregroundStyle(Theme.accent)
        .background(Theme.peach.opacity(0.45), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func load() async {
        do {
            offers = try await supabase
                .rpc("my_offers", params: ["p_membership_id": membershipID.uuidString])
                .execute()
                .value
        } catch {
            #if DEBUG
            print("offers didn't load:", error) // shows in the xcode console if something's off
            #endif
            offers = []
        }
    }
}

// the screen you show the cashier
struct OfferCodeSheet: View {
    let offer: CardOffer
    let membershipID: UUID
    let shopName: String
    @Environment(\.dismiss) private var dismiss
    @State private var code: String?
    @State private var error: String?

    var body: some View {
        VStack(spacing: 18) {
            Text(shopName).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
            Text(offer.name).font(.title.weight(.black)).multilineTextAlignment(.center)
            if offer.require_code {
                if let code {
                    Text("Show this to staff").font(.headline)
                    Text(code.map(String.init).joined(separator: " "))
                        .font(.system(size: 56, weight: .heavy, design: .monospaced))
                        .padding(.vertical, 18).padding(.horizontal, 28)
                        .background(Theme.peach, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                    Text("Good for 10 minutes").font(.footnote).foregroundStyle(.secondary)
                } else if let error {
                    Text(error).foregroundStyle(.red).multilineTextAlignment(.center)
                } else {
                    ProgressView()
                }
            } else {
                Text("Show your card at the counter and ask for this offer. Staff mark it used.")
                    .multilineTextAlignment(.center).foregroundStyle(.secondary)
            }
            Text(offer.when).font(.footnote).foregroundStyle(.secondary)
            Button("Done") { dismiss() }.font(.headline).padding(.top, 6)
        }
        .padding(28)
        .presentationDetents([.medium])
        .task {
            guard offer.require_code else { return }
            do {
                code = try await supabase
                    .rpc("request_offer", params: ["p_membership_id": membershipID.uuidString, "p_offer_id": offer.id.uuidString])
                    .execute()
                    .value
            } catch {
                self.error = "This offer isn’t available right now. Check the days and times."
            }
        }
    }
}

// a straight vertical line, for the coupon's tear line
private struct Line: Shape {
    func path(in rect: CGRect) -> Path {
        Path { p in
            p.move(to: CGPoint(x: rect.midX, y: rect.minY))
            p.addLine(to: CGPoint(x: rect.midX, y: rect.maxY))
        }
    }
}
