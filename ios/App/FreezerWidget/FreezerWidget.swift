import SwiftUI
import WidgetKit

private struct FreezerEntry: TimelineEntry {
    let date: Date
    let menu: FreezerMenu?

    var caption: String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US")
        formatter.timeZone = TimeZone(identifier: "America/Chicago")
        formatter.dateFormat = "MMM d, h:mm a"
        if let time = menu?.checked {
            return "Checked " + formatter.string(from: Date(timeIntervalSince1970: time / 1000))
        }
        if let time = menu?.updated {
            return "Updated " + formatter.string(from: Date(timeIntervalSince1970: time / 1000))
        }
        return "Date unavailable"
    }
}

private struct FreezerProvider: TimelineProvider {
    func placeholder(in context: Context) -> FreezerEntry {
        FreezerEntry(date: Date(), menu: FreezerMenu(names: ["Double Chocolate", "Classic Vanilla",
            "Apple Cinnamon", "Cookies & Cream"], updated: nil, checked: nil))
    }

    func getSnapshot(in context: Context, completion: @escaping (FreezerEntry) -> Void) {
        let entry = FreezerEntry(date: Date(), menu: FreezerMenu.read())
        completion(context.isPreview && entry.menu == nil ? placeholder(in: context) : entry)
    }

    // An absolute date keeps the saved view honest between app visits.
    func getTimeline(in context: Context, completion: @escaping (Timeline<FreezerEntry>) -> Void) {
        let entry = FreezerEntry(date: Date(), menu: FreezerMenu.read())
        completion(Timeline(entries: [entry], policy: .never))
    }
}

private struct FreezerView: View {
    @Environment(\.widgetFamily) private var family
    let entry: FreezerEntry
    let cream = Color(red: 1, green: 0.973, blue: 0.941)
    let berry = Color(red: 0.50, green: 0.16, blue: 0.45)

    private var content: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack {
                Label("Janarty’s", systemImage: "heart.fill").font(.headline)
                Spacer()
                Text("Saved menu").font(.caption)
            }.foregroundColor(berry)
            if let menu = entry.menu {
                if menu.names.isEmpty {
                    Text("No scoops listed. Open for details.")
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())],
                              alignment: .leading, spacing: family == .systemLarge ? 10 : 3) {
                        ForEach(menu.names.indices, id: \.self) { index in
                            Text(menu.names[index])
                                .font(family == .systemLarge ? .subheadline : .caption)
                                .lineLimit(family == .systemLarge ? 2 : 1)
                                .minimumScaleFactor(0.85)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
            } else {
                Text("Open Janarty’s to load the freezer.")
            }
            if entry.menu != nil {
                Text(entry.caption + " · Tap to refresh").font(.caption2).foregroundColor(berry)
            }
        }
        .foregroundColor(Color(red: 0.16, green: 0.11, blue: 0.11))
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    var body: some View {
        if #available(iOSApplicationExtension 17.0, *) {
            content.containerBackground(for: .widget) { cream }
        } else {
            content.padding().background(cream)
        }
    }
}

@main
struct JanartysFreezer: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: FreezerMenu.kind, provider: FreezerProvider()) { entry in
            FreezerView(entry: entry)
        }
        .configurationDisplayName("Janarty’s freezer")
        .description("See the last menu saved when you opened Janarty’s.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}
