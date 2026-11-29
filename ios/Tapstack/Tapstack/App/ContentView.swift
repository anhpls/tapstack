//
//  ContentView.swift
//  Tapstack
//
//  Created by Anh Huynh on 11/25/26.
//

import SwiftUI
import Supabase

struct ContentView: View {
    @State private var store = CardStore()
    @State private var showingJoin = false
    @State private var showingAddOwn = false
    @State private var roles: [ShopRole] = []
    @State private var businessShop: ShopRole?
    @State private var showingBirthday = false
    @State private var birthday = BirthdayStore.shared
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        if let shop = businessShop {
            BusinessHomeView(shop: shop) { businessShop = nil }
        } else {
            NavigationStack {
                HomeView(cards: store.cards, onRefresh: { await store.load() })
                    .overlay {
                        if store.cards.isEmpty && !store.isLoading {
                            ContentUnavailableView("No cards yet",
                                                   systemImage: "rectangle.stack",
                                                   description: Text("Tap + to add your first card."))
                        }
                    }
                    .navigationTitle("Tapstack")
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            Menu {
                                ForEach(roles) { role in
                                    Button("Switch to Business: \(role.shops.name)") {
                                        businessShop = role
                                    }
                                }
                                Button(birthday.birthday.map { "Birthday: \($0.label)" } ?? "Add your birthday",
                                       systemImage: "birthday.cake") {
                                    showingBirthday = true
                                }
                                Button("Sign out", role: .destructive) {
                                    Task { try? await supabase.auth.signOut() }
                                }
                            } label: {
                                Image(systemName: "person.crop.circle")
                            }
                        }
                        ToolbarItem(placement: .topBarTrailing) {
                            Menu {
                                Button("Join a Tapstack shop", systemImage: "storefront") { showingJoin = true }
                                Button("Add your own card", systemImage: "camera.viewfinder") { showingAddOwn = true }
                            } label: {
                                Image(systemName: "plus")
                            }
                        }
                    }
                    .task {
                        await store.load()
                        await store.startLive()   // live stamps + rewards from the counter
                        await birthday.load()
                        roles = (try? await supabase
                            .from("shop_members")
                            .select("shop_id, role, shops(name)")
                            .execute()
                            .value) ?? []
                    }
                    // realtime pauses in the background, so catch up when the app opens again
                    .onChange(of: scenePhase) { _, phase in
                        if phase == .active { Task { await store.load() } }
                    }
                    .sheet(isPresented: $showingJoin) {
                        JoinShopView(store: store)
                    }
                    .sheet(isPresented: $showingAddOwn) {
                        AddPersonalCardView(store: store)
                    }
                    .sheet(isPresented: $showingBirthday) {
                        BirthdaySheet()
                    }
                    .environment(store)
            }
        }
    }
}

#Preview {
    ContentView()
}
