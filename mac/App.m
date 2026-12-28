// Driftglass.app: the same page, full screen on every display.
// Keys: 1 to 6 scene, S next scene, C cycle, T theme, + / - clock size, [ / ] speed, O settings panel.
// Any other key quits; the mouse and clicks belong to the page. While the settings panel or a pop-up is open, Esc closes it.
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface KeyWindow : NSWindow
@end
@implementation KeyWindow
- (BOOL)canBecomeKeyWindow { return YES; }
@end

@interface AppDelegate : NSObject <NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate>
@property (nonatomic, strong) NSMutableArray<NSWindow *> *windows;
@property (nonatomic, strong) NSMutableArray<WKWebView *> *webs;
@property (nonatomic, strong) id activity;
@property (nonatomic) BOOL cursorHidden;
@property (nonatomic, strong) NSHashTable *openIn;        // the displays with a panel or pop-up open
@property (nonatomic, strong) NSHashTable *awakeIn;       // and those where the mouse is in use
@property (nonatomic, readonly) BOOL panelOpen;
@end

static NSString *Clean(NSString *s) {                    // settings are plain words, numbers and commas
    NSCharacterSet *bad = [[NSCharacterSet characterSetWithCharactersInString:
        @"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789,.-"] invertedSet];
    return [[(s ?: @"") componentsSeparatedByCharactersInSet:bad] componentsJoinedByString:@""];
}

static NSArray<NSString *> *SettingKeys(void) {
    return @[@"scene", @"theme", @"clock", @"lines", @"fps", @"lat", @"lon", @"station", @"river", @"place", @"world", @"dim", @"dimlevel",
             @"speed", @"activity", @"clockon", @"infoon", @"infosize", @"infobright", @"clockbright", @"bright", @"clockpos", @"infopos"];
}

@implementation AppDelegate

- (BOOL)panelOpen { return self.openIn.allObjects.count > 0; }
- (void)settleCursor { [self showCursor:self.panelOpen || self.awakeIn.allObjects.count > 0]; }
- (void)note:(BOOL)on web:(WKWebView *)web in:(NSHashTable *)table { if (!web) return; if (on) [table addObject:web]; else [table removeObject:web]; }

// Hiding and showing the pointer must stay balanced, so remember which it is.
- (void)showCursor:(BOOL)show {
    if (show == !self.cursorHidden) return;
    self.cursorHidden = !show;
    if (show) [NSCursor unhide]; else [NSCursor hide];
}

- (NSString *)settingsJSON {
    NSUserDefaults *d = NSUserDefaults.standardUserDefaults;
    [d registerDefaults:@{@"scene": @"bloom", @"theme": @"dark", @"clock": @"100", @"lines": @"sun,tide,sea,moon", @"fps": @"30",
                          @"lat": @"", @"lon": @"", @"station": @"", @"river": @"", @"place": @"", @"world": @"1", @"dim": @"off", @"dimlevel": @"40",
                          @"speed": @"60", @"activity": @"60", @"clockon": @"1", @"infoon": @"1", @"infosize": @"100", @"infobright": @"100", @"clockbright": @"100", @"bright": @"100", @"clockpos": @"", @"infopos": @""}];
    NSMutableArray<NSString *> *parts = [NSMutableArray array];
    for (NSString *k in SettingKeys()) [parts addObject:[NSString stringWithFormat:@"%@:'%@'", k, Clean([d stringForKey:k])]];
    return [NSString stringWithFormat:@"{%@}", [parts componentsJoinedByString:@","]];
}

// The page reports each change it makes: remember it, and pass it to the other displays.
- (void)userContentController:(WKUserContentController *)ucc didReceiveScriptMessage:(WKScriptMessage *)message {
    if (![message.body isKindOfClass:NSDictionary.class]) return;
    NSString *key = Clean([message.body[@"key"] description]), *value = Clean([message.body[@"value"] description]);
    if ([key isEqualToString:@"panel"]) {
        BOOL open = [value isEqualToString:@"1"];
        [self note:open web:message.webView in:self.openIn];
        [self settleCursor];
        if (open) [message.webView.window makeKeyAndOrderFront:nil];
        return;
    }
    if ([key isEqualToString:@"awake"]) {                    // the page shows its controls while the mouse is in use
        [self note:[value isEqualToString:@"1"] web:message.webView in:self.awakeIn];
        [self settleCursor];
        return;
    }
    if (![SettingKeys() containsObject:key] || value.length > 64) return;
    [NSUserDefaults.standardUserDefaults setObject:value forKey:key];
    NSString *js = [NSString stringWithFormat:@"window.DRIFTGLASS&&DRIFTGLASS.apply('%@','%@')", key, value];
    for (WKWebView *v in self.webs) if (v != message.webView) [v evaluateJavaScript:js completionHandler:nil];
}

// The bundled page is the only document these web views may show.
- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action
                                                     decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = action.request.URL, *page = [NSBundle.mainBundle URLForResource:@"index" withExtension:@"html"];
    BOOL ours = url.isFileURL && page && [url.URLByStandardizingPath.path isEqualToString:page.URLByStandardizingPath.path];
    decisionHandler(ours ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

// If the page's process dies there is nothing to show and nothing to answer Esc: leave.
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView { [NSApp terminate:nil]; }

// Losing focus (Cmd+Tab, Mission Control) must not leave top-level windows that no key can dismiss.
- (void)applicationDidResignActive:(NSNotification *)note { [NSApp terminate:nil]; }

- (void)run:(NSString *)js everywhere:(BOOL)everywhere {
    if (everywhere) for (WKWebView *v in self.webs) [v evaluateJavaScript:js completionHandler:nil];
    else [self.webs.firstObject evaluateJavaScript:js completionHandler:nil];
}

- (void)applicationDidFinishLaunching:(NSNotification *)note {
    self.windows = [NSMutableArray array];
    self.webs = [NSMutableArray array];
    self.openIn = [NSHashTable weakObjectsHashTable];
    self.awakeIn = [NSHashTable weakObjectsHashTable];
    NSString *boot = [NSString stringWithFormat:@"window.DRIFTGLASS_HOST=true;window.DRIFTGLASS_SETTINGS=%@;", [self settingsJSON]];
    NSURL *page = [NSBundle.mainBundle URLForResource:@"index" withExtension:@"html"];

    for (NSScreen *screen in NSScreen.screens) {
        KeyWindow *w = [[KeyWindow alloc] initWithContentRect:screen.frame
                                                    styleMask:NSWindowStyleMaskBorderless
                                                      backing:NSBackingStoreBuffered defer:NO];
        w.level = NSScreenSaverWindowLevel;
        w.backgroundColor = NSColor.blackColor;
        w.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorStationary;
        [w setFrame:screen.frame display:YES];

        WKWebViewConfiguration *cfg = [WKWebViewConfiguration new];
        [cfg.userContentController addScriptMessageHandler:self name:@"driftglass"];
        [cfg.userContentController addUserScript:
            [[WKUserScript alloc] initWithSource:boot
                                   injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                                forMainFrameOnly:YES]];
        WKWebView *web = [[WKWebView alloc] initWithFrame:w.contentView.bounds configuration:cfg];
        web.navigationDelegate = self;
        web.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        @try { [web setValue:@NO forKey:@"drawsBackground"]; } @catch (NSException *e) {}   // cosmetic only; never worth a crash
        [w.contentView addSubview:web];
        if (page) [web loadFileURL:page allowingReadAccessToURL:page.URLByDeletingLastPathComponent];

        [self.webs addObject:web];
        [w makeKeyAndOrderFront:nil];
        [self.windows addObject:w];
    }

    NSApp.presentationOptions = NSApplicationPresentationHideDock | NSApplicationPresentationHideMenuBar;
    [NSApp activateIgnoringOtherApps:YES];
    [self showCursor:NO];
    self.activity = [NSProcessInfo.processInfo
        beginActivityWithOptions:NSActivityIdleDisplaySleepDisabled | NSActivityUserInitiated
                          reason:@"Driftglass is on screen"];

    NSEventMask mask = NSEventMaskKeyDown;
    __weak typeof(self) me = self;
    [NSEvent addLocalMonitorForEventsMatchingMask:mask handler:^NSEvent *(NSEvent *e) {
        BOOL key = e.type == NSEventTypeKeyDown && !(e.modifierFlags & NSEventModifierFlagCommand);
        NSString *k = key ? e.charactersIgnoringModifiers.lowercaseString : @"";
        if (e.type == NSEventTypeKeyDown && (e.modifierFlags & NSEventModifierFlagCommand) &&
            ([e.charactersIgnoringModifiers.lowercaseString isEqualToString:@"q"] || [e.characters.lowercaseString isEqualToString:@"q"])) { [NSApp terminate:nil]; return nil; }
        if (me.panelOpen) {                                  // the panel takes the mouse; O or Esc closes it
            if (key && e.keyCode == 53) {                        // Esc closes it here too, whatever the page does
                [me.openIn removeAllObjects]; [me settleCursor];
                [me run:@"DRIFTGLASS.togglePanel(false)" everywhere:YES];
                return nil;
            }
            return e;                                        // typing and clicks go to the panel
        }
        if (key) {
            NSDictionary<NSString *, NSString *> *all = @{
                @"1": @"DRIFTGLASS.setScene('bloom')", @"2": @"DRIFTGLASS.setScene('shark')", @"3": @"DRIFTGLASS.setScene('whale')",
                @"4": @"DRIFTGLASS.setScene('dolphins')", @"5": @"DRIFTGLASS.setScene('surface')", @"6": @"DRIFTGLASS.setScene('mantas')",
                @"c": @"DRIFTGLASS.setScene('cycle')" };
            NSDictionary<NSString *, NSString *> *one = @{                // made once; the app relays the result to other displays
                @"t": @"DRIFTGLASS.nextTheme()", @"+": @"DRIFTGLASS.clockStep(10)", @"=": @"DRIFTGLASS.clockStep(10)",
                @"-": @"DRIFTGLASS.clockStep(-10)", @"_": @"DRIFTGLASS.clockStep(-10)",
                @"]": @"DRIFTGLASS.speedStep(10)", @"[": @"DRIFTGLASS.speedStep(-10)", @"o": @"DRIFTGLASS.togglePanel(true)", @"a": @"DRIFTGLASS.setBlockOn('info')" };
            if ([k isEqualToString:@"s"]) {                  // step once, then show the same scene on every display
                [me.webs.firstObject evaluateJavaScript:@"DRIFTGLASS.nextScene()" completionHandler:^(id result, NSError *error) {
                    NSString *name = Clean([result description]);
                    if (!name.length) return;
                    NSString *js = [NSString stringWithFormat:@"DRIFTGLASS.show('%@')", name];
                    for (WKWebView *v in me.webs) if (v != me.webs.firstObject) [v evaluateJavaScript:js completionHandler:nil];
                }];
                return nil;
            }
            if (all[k]) { [me run:all[k] everywhere:YES]; return nil; }
            if (one[k]) { [me run:one[k] everywhere:NO]; return nil; }
        }
        if (e.modifierFlags & NSEventModifierFlagCommand) return e;
        [NSApp terminate:nil];
        return nil;
    }];
    for (NSWindow *w in self.windows) w.acceptsMouseMovedEvents = YES;
}

- (void)applicationWillTerminate:(NSNotification *)note { [self showCursor:YES]; }
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app { return YES; }

@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        static AppDelegate *d;                               // the app's delegate reference is weak
        d = [AppDelegate new];
        app.delegate = d;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        [app run];
    }
    return 0;
}
