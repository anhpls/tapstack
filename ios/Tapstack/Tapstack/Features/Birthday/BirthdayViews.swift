//
//  BirthdayViews.swift
//  Tapstack
//

import SwiftUI

// the little row on a card: "add your birthday, double stamps that week"
struct BirthdayPrompt: View {
    @State private var store = BirthdayStore.shared
    @State private var showingPicker = false

    var body: some View {
        if store.showPrompt {
            HStack(spacing: 12) {
                Image(systemName: "birthday.cake.fill")
                    .foregroundStyle(Theme.accent)
                    .frame(width: 36, height: 36)
                    .background(Theme.peach, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text("Add your birthday").font(.subheadline.weight(.semibold))
                    Text("Shops can give you a birthday treat").font(.caption).foregroundStyle(.secondary)
                }
                Spacer()
                Button("Add") { showingPicker = true }
                    .font(.subheadline.weight(.semibold))
                    .padding(.horizontal, 14).padding(.vertical, 7)
                    .background(Theme.navy, in: Capsule())
                    .foregroundStyle(.white)
                Button {
                    withAnimation { store.promptDismissed = true }
                } label: {
                    Image(systemName: "xmark").font(.caption.weight(.bold)).foregroundStyle(.secondary)
                }
                .accessibilityLabel("Not now")
            }
            .padding(12)
            .background(.white, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .sheet(isPresented: $showingPicker) { BirthdaySheet() }
        }
    }
}

// pick month + day. also opened from the profile menu
struct BirthdaySheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var store = BirthdayStore.shared
    @State private var month = Calendar.current.component(.month, from: .now)
    @State private var day = 1
    @State private var error: String?
    @State private var saving = false

    // feb gets 29 so leap day birthdays work. the db rejects anything impossible
    private var daysInMonth: Int { [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Month", selection: $month) {
                        ForEach(1...12, id: \.self) { Text(Calendar.current.monthSymbols[$0 - 1]).tag($0) }
                    }
                    Picker("Day", selection: $day) {
                        ForEach(1...daysInMonth, id: \.self) { Text("\($0)").tag($0) }
                    }
                } footer: {
                    Text("No year needed. Shops never see the date, only that it’s your birthday week.")
                }
                if let error {
                    Text(error).foregroundStyle(.red).font(.footnote)
                }
                if store.birthday != nil {
                    Button("Remove my birthday", role: .destructive) {
                        Task { await store.remove(); dismiss() }
                    }
                }
            }
            .navigationTitle("Your birthday")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(saving ? "Saving…" : "Save") {
                        Task {
                            saving = true
                            error = await store.save(month: month, day: day)
                            saving = false
                            if error == nil { dismiss() }
                        }
                    }
                    .disabled(saving)
                }
            }
            .onChange(of: month) { _, _ in day = min(day, daysInMonth) }
            .onAppear {
                if let b = store.birthday { month = b.month; day = b.day }
            }
        }
        .presentationDetents([.medium])
    }
}
