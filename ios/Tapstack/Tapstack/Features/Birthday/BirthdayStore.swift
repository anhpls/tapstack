//
//  BirthdayStore.swift
//  Tapstack
//

import SwiftUI
import Supabase

// your birthday, month + day only. one per person, every shop can celebrate it,
// and shops never see the date (the db only tells them "birthday this week")
struct Birthday: Codable, Equatable {
    let month: Int
    let day: Int

    var label: String {
        let name = Calendar.current.monthSymbols[month - 1]
        return "\(name) \(day)"
    }
}

@MainActor
@Observable
final class BirthdayStore {
    static let shared = BirthdayStore()

    var birthday: Birthday?
    var loaded = false

    // once they tap × on the card prompt we stop asking. they can still add it from the menu
    var promptDismissed: Bool {
        get { UserDefaults.standard.bool(forKey: "birthdayPromptDismissed") }
        set { UserDefaults.standard.set(newValue, forKey: "birthdayPromptDismissed") }
    }

    var showPrompt: Bool { loaded && birthday == nil && !promptDismissed }

    func load() async {
        // rls only returns your own row
        let rows: [Birthday] = (try? await supabase
            .from("birthdays")
            .select("month, day")
            .execute()
            .value) ?? []
        birthday = rows.first
        loaded = true
    }

    // returns an error message, or nil if it saved
    func save(month: Int, day: Int) async -> String? {
        struct Row: Encodable { let user_id: UUID; let month: Int; let day: Int }
        do {
            let uid = try await supabase.auth.session.user.id
            try await supabase
                .from("birthdays")
                .upsert(Row(user_id: uid, month: month, day: day))
                .execute()
            birthday = Birthday(month: month, day: day)
            return nil
        } catch {
            return "Couldn't save that date. Check the day and try again."
        }
    }

    func remove() async {
        guard let uid = try? await supabase.auth.session.user.id else { return }
        _ = try? await supabase.from("birthdays").delete().eq("user_id", value: uid).execute()
        birthday = nil
    }
}
