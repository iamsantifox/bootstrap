import SwiftUI

enum ShotlistTheme {
    static let bg = Color(red: 0.035, green: 0.031, blue: 0.027)
    static let card = Color(red: 0.122, green: 0.106, blue: 0.090)
    static let tungsten = Color(red: 0.886, green: 0.631, blue: 0.353)
    static let film = Color(red: 0.561, green: 0.749, blue: 0.533)
    static let text = Color(red: 0.965, green: 0.937, blue: 0.894)
    static let muted = Color(red: 0.702, green: 0.659, blue: 0.604)
}

struct ShotlistBackground: ViewModifier {
    func body(content: Content) -> some View {
        content
            .scrollContentBackground(.hidden)
            .background(ShotlistTheme.bg.ignoresSafeArea())
            .toolbarBackground(ShotlistTheme.bg, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
    }
}

extension View {
    func shotlistScreen() -> some View {
        modifier(ShotlistBackground())
    }
}
