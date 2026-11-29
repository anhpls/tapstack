//
//  CardView.swift
//  Tapstack
//
//  Created by Anh Huynh on 11/25/26.
//

import SwiftUI

struct CardView: View {
    let card: LoyaltyCard
    
    var body: some View {
        if let url = card.imageURL {
            // real scanned artwork. verified cards show progress, personal ones show they're pending
            RealCardView(imageURL: url,
                         aspectRatio: card.imageAspect ?? 1.75,
                         badge: !card.isVerified
                            ? "Not verified · \(card.stamps) pending"
                            : card.usesPoints
                            ? "\(card.stamps) pts"
                            : "\(min(card.stamps, card.stampsNeeded))/\(card.stampsNeeded) stamps",
                         title: card.shopName)
        } else {
            standardCard
        }
    }
    
    // Tapstack shop card
    private var standardCard: some View {
        let ready = card.stamps >= card.stampsNeeded
        let ink: Color = card.color.isDark ? .white : Theme.navy   // readable on any shop color
        
        return VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text(card.shopName).font(.title3.bold())
                Spacer()
                Text(card.usesPoints ? "\(card.stamps) pts" : "\(min(card.stamps, card.stampsNeeded))/\(card.stampsNeeded)")
                    .font(.subheadline.monospacedDigit())
            }

            Spacer(minLength: 0)

            // points: a bar with a checkpoint dot for every reward on the ladder.
            // too many stamps to draw as dots: a plain bar. otherwise one dot per stamp
            if card.usesPoints {
                PointsLadder(points: card.stamps, levels: card.levels, fallbackTop: card.stampsNeeded, ink: ink, fill: card.color)
            } else if card.stampsNeeded > 12 {
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule().fill(ink.opacity(0.2))
                        Capsule().fill(ink)
                            .frame(width: geo.size.width * min(1, Double(card.stamps) / Double(max(card.stampsNeeded, 1))))
                    }
                }
                .frame(height: 12)
            } else {
                HStack(spacing: 6) {
                    ForEach(0..<card.stampsNeeded, id: \.self) { i in
                        Circle()
                            .fill(i < card.stamps ? ink : ink.opacity(0.2))
                            .frame(maxWidth: 18, maxHeight: 18) // shrinks instead of pushing the card wider
                            .aspectRatio(1, contentMode: .fit)
                    }
                }
            }

            Text(footer(ready: ready))
            .font(.footnote.weight(ready ? .semibold : .regular))
            .opacity(0.85)
        }
        .foregroundStyle(ink)
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .aspectRatio(1.75, contentMode: .fit)            // same shape as a real card
        .background {
            ZStack {
                card.color
                //                ChevronPattern()
                CardSheen()
            }
        }
        .premiumCard()
    }

    private func footer(ready: Bool) -> String {
        let left = card.stampsNeeded - card.stamps
        if card.usesPoints {
            // aim at the next rung they haven't reached yet
            if let next = card.levels.first(where: { $0.points > card.stamps }) {
                let reached = card.levels.filter { $0.points <= card.stamps }.count
                return reached > 0
                    ? "\(reached) reward\(reached == 1 ? "" : "s") ready · \(next.points - card.stamps) pts to \(next.name)"
                    : "\(next.points - card.stamps) pts to: \(next.name)"
            }
            if !card.levels.isEmpty { return "🎉 Every reward unlocked" }
            return left <= 0 ? "🎉 Reward ready: \(card.reward)" : "\(left) pts to: \(card.reward)"
        }
        if ready { return "🎉 Reward ready: \(card.reward)" }
        return left == 1 ? "1 visit from: \(card.reward)" : "\(left) visits till: \(card.reward)"
    }
}

    #Preview {
        CardView(card: LoyaltyCard.samples[1]).padding()
    }


// the points bar on a card: fills toward the top reward, with a dot at each rung of the ladder
struct PointsLadder: View {
    let points: Int
    let levels: [RewardLevel]
    let fallbackTop: Int
    let ink: Color
    let fill: Color

    var body: some View {
        let top = Double(max(levels.last?.points ?? fallbackTop, 1))
        GeometryReader { geo in
            let w = geo.size.width
            ZStack(alignment: .leading) {
                Capsule().fill(ink.opacity(0.2)).frame(height: 8)
                Capsule().fill(ink).frame(width: w * min(1, Double(points) / top), height: 8)
                ForEach(levels, id: \.self) { level in
                    let reached = points >= level.points
                    Circle()
                        .fill(reached ? ink : fill)
                        .overlay(Circle().stroke(ink, lineWidth: 2))
                        .frame(width: 16, height: 16)
                        // keep the end dots inside the bar
                        .position(x: min(max(8, w * Double(level.points) / top), w - 8), y: 8)
                }
            }
        }
        .frame(height: 16)
        .accessibilityLabel("\(points) points")
    }
}
