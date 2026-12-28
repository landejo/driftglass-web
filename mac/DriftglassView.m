// Driftglass.saver: a ScreenSaverView that hosts web/index.html in a WKWebView.
// Its settings live in an Options sheet and ScreenSaverDefaults.
#import <ScreenSaver/ScreenSaver.h>
#import <WebKit/WebKit.h>

static NSArray<NSString *> *SceneIDs(void) { return @[@"bloom", @"shark", @"whale", @"dolphins", @"surface", @"mantas", @"cycle", @"random"]; }
// The scene saved in the settings. A name from an earlier version, since replaced, stands for the dolphins.
static NSString *SavedScene(NSUserDefaults *d) {
    NSString *v = [d stringForKey:@"scene"];
    return [v isEqualToString:@"sealions"] ? @"dolphins" : v;
}
static NSArray<NSString *> *SceneTitles(void) {
    return @[@"Jellyfish", @"Great white", @"Humpback and calf", @"Dolphins", @"Whale watch (above water)", @"Rays",
             @"Cycle through all", @"Random each time"];
}
static NSArray<NSString *> *ThemeIDs(void) { return @[@"dark", @"ocean"]; }
static NSArray<NSString *> *ThemeTitles(void) { return @[@"Dark", @"Dark ocean"]; }
static NSArray<NSString *> *PosIDs(void) { return @[@"", @"tl", @"tc", @"tr", @"c", @"bl", @"bc", @"br"]; }
static NSArray<NSString *> *PosTitles(void) {
    return @[@"Default place", @"Top left", @"Top centre", @"Top right", @"Centre", @"Bottom left", @"Bottom centre", @"Bottom right"];
}
static NSArray<NSString *> *LineIDs(void) { return @[@"sun", @"tide", @"sea", @"moon", @"year"]; }
static NSArray<NSString *> *LineTitles(void) {
    return @[@"Sun", @"Tide curve", @"Sea state", @"Moon", @"Day of the year"];
}
static NSArray<NSString *> *DimIDs(void) { return @[@"off", @"sunset", @"22-06"]; }
static NSArray<NSString *> *DimTitles(void) { return @[@"Never", @"Sunset to sunrise", @"10 pm to 6 am"]; }

static ScreenSaverDefaults *Prefs(void) {
    ScreenSaverDefaults *d = [ScreenSaverDefaults defaultsForModuleWithName:@"local.driftglass.saver"];
    [d registerDefaults:@{@"scene": @"bloom", @"theme": @"dark", @"clock": @100, @"lines": @"sun,tide,sea,moon",
                          @"lat": @"", @"lon": @"", @"station": @"", @"river": @"",
                          @"world": @YES, @"dim": @"off", @"dimlevel": @40, @"speed": @60, @"activity": @60,
                          @"clockon": @YES, @"infoon": @YES, @"infosize": @100, @"infobright": @100, @"clockbright": @100, @"clockpos": @"", @"infopos": @""}];
    return d;
}
static NSString *Pick(NSString *value, NSArray<NSString *> *allowed, NSString *fallback) {
    return [allowed containsObject:value] ? value : fallback;
}
// A number in range, written back out by us: nothing typed by the user is passed through as text.
static NSString *Coordinate(NSString *text, double limit, NSString *fallback) {
    NSScanner *sc = [NSScanner scannerWithString:[text ?: @"" stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet]];
    double v = 0;
    if (![sc scanDouble:&v] || !sc.isAtEnd || v != v || fabs(v) > limit) return fallback;
    return [NSString stringWithFormat:@"%.4f", v];
}
static NSString *Station(NSString *text) {                 // NOAA ids are short and alphanumeric
    NSCharacterSet *bad = [[NSCharacterSet characterSetWithCharactersInString:
        @"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"] invertedSet];
    NSString *s = [[(text ?: @"") componentsSeparatedByCharactersInSet:bad] componentsJoinedByString:@""];
    return (s.length >= 5 && s.length <= 10) ? s : @"";
}
static NSString *Gauge(NSString *text) {                   // USGS river gauges are 8 to 15 digits
    NSString *s = [(text ?: @"") stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
    NSCharacterSet *bad = [[NSCharacterSet characterSetWithCharactersInString:@"0123456789"] invertedSet];
    if ([s rangeOfCharacterFromSet:bad].location != NSNotFound) return @"";
    return (s.length >= 8 && s.length <= 15) ? s : @"";
}
// Only known words and validated numbers ever reach the page, so the settings script needs no escaping.
static NSString *SettingsJSON(void) {
    ScreenSaverDefaults *d = Prefs();
    NSMutableArray<NSString *> *lines = [NSMutableArray array];
    for (NSString *k in [[d stringForKey:@"lines"] componentsSeparatedByString:@","])
        if ([LineIDs() containsObject:k]) [lines addObject:k];
    NSInteger clock = MAX(40, MIN(250, [d integerForKey:@"clock"]));
    NSInteger dimLevel = MAX(10, MIN(100, [d integerForKey:@"dimlevel"]));
    NSInteger speed = MAX(25, MIN(200, [d integerForKey:@"speed"])), infoSize = MAX(50, MIN(250, [d integerForKey:@"infosize"]));
    return [NSString stringWithFormat:
            @"{scene:'%@',theme:'%@',clock:%ld,lines:'%@',lat:'%@',lon:'%@',station:'%@',river:'%@',world:'%@',dim:'%@',dimlevel:%ld,"
            @"speed:%ld,activity:%ld,clockon:'%@',infoon:'%@',infosize:%ld,infobright:%ld,clockbright:%ld,clockpos:'%@',infopos:'%@'}",
            Pick(SavedScene(d), SceneIDs(), @"bloom"), Pick([d stringForKey:@"theme"], ThemeIDs(), @"dark"),
            (long)clock, [lines componentsJoinedByString:@","],
            Coordinate([d stringForKey:@"lat"], 90, @""), Coordinate([d stringForKey:@"lon"], 180, @""),
            Station([d stringForKey:@"station"]), Gauge([d stringForKey:@"river"]), [d boolForKey:@"world"] ? @"1" : @"0",
            Pick([d stringForKey:@"dim"], DimIDs(), @"off"), (long)dimLevel,
            (long)speed, (long)MAX(0, MIN(100, [d integerForKey:@"activity"])), [d boolForKey:@"clockon"] ? @"1" : @"0", [d boolForKey:@"infoon"] ? @"1" : @"0", (long)infoSize, (long)MAX(20, MIN(160, [d integerForKey:@"infobright"])), (long)MAX(20, MIN(160, [d integerForKey:@"clockbright"])),
            Pick([d stringForKey:@"clockpos"], PosIDs(), @""), Pick([d stringForKey:@"infopos"], PosIDs(), @"")];
}

@interface DriftglassView : ScreenSaverView <WKNavigationDelegate>
@property (nonatomic, strong) WKWebView *web;
@property (nonatomic, strong) NSWindow *sheet;
@property (nonatomic, strong) NSPopUpButton *scenePopup;
@property (nonatomic, strong) NSPopUpButton *themePopup;
@property (nonatomic, strong) NSPopUpButton *dimPopup;
@property (nonatomic, strong) NSSlider *clockSlider;
@property (nonatomic, strong) NSTextField *clockValue;
@property (nonatomic, strong) NSSlider *dimSlider;
@property (nonatomic, strong) NSTextField *dimValue;
@property (nonatomic, strong) NSTextField *latField;
@property (nonatomic, strong) NSTextField *lonField;
@property (nonatomic, strong) NSTextField *placeField;
@property (nonatomic, strong) NSTextField *placeNote;
@property (nonatomic, strong) NSTextField *stationField;
@property (nonatomic, strong) NSTextField *riverField;
@property (nonatomic, strong) NSButton *worldCheck;
@property (nonatomic, strong) NSArray<NSButton *> *lineChecks;
@property (nonatomic, strong) NSSlider *speedSlider;
@property (nonatomic, strong) NSTextField *speedValue;
@property (nonatomic, strong) NSSlider *activitySlider;
@property (nonatomic, strong) NSTextField *activityValue;
@property (nonatomic, strong) NSSlider *infoSlider;
@property (nonatomic, strong) NSTextField *infoValue;
@property (nonatomic, strong) NSSlider *glowSlider;
@property (nonatomic, strong) NSTextField *glowValue;
@property (nonatomic, strong) NSSlider *clockGlowSlider;
@property (nonatomic, strong) NSTextField *clockGlowValue;
@property (nonatomic, strong) NSButton *clockCheck;
@property (nonatomic, strong) NSButton *infoCheck;
@property (nonatomic, strong) NSPopUpButton *clockPosPopup;
@property (nonatomic, strong) NSPopUpButton *infoPosPopup;
@end

@implementation DriftglassView

- (instancetype)initWithFrame:(NSRect)frame isPreview:(BOOL)isPreview {
    self = [super initWithFrame:frame isPreview:isPreview];
    if (!self) return nil;
    // legacyScreenSaver can pass isPreview=YES to full-screen instances, so judge by size instead
    BOOL small = frame.size.width < 480 && frame.size.height < 360;
    self.wantsLayer = YES;
    self.layer.backgroundColor = NSColor.blackColor.CGColor;

    WKWebViewConfiguration *cfg = [WKWebViewConfiguration new];
    NSString *js = [NSString stringWithFormat:
                    @"window.DRIFTGLASS_HOST=true;window.DRIFTGLASS_PREVIEW=%@;window.DRIFTGLASS_SETTINGS=%@;",
                    small ? @"true" : @"false", SettingsJSON()];
    [cfg.userContentController addUserScript:
        [[WKUserScript alloc] initWithSource:js
                               injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                            forMainFrameOnly:YES]];

    self.web = [[WKWebView alloc] initWithFrame:self.bounds configuration:cfg];
    self.web.navigationDelegate = self;
    self.web.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    @try { [self.web setValue:@NO forKey:@"drawsBackground"]; } @catch (NSException *e) {}   // cosmetic only; never worth a crash
    [self addSubview:self.web];

    NSURL *page = [[NSBundle bundleForClass:self.class] URLForResource:@"index" withExtension:@"html"];
    if (page) [self.web loadFileURL:page allowingReadAccessToURL:page.URLByDeletingLastPathComponent];

    // macOS 14+ keeps the saver host alive after dismissal and never calls
    // stopAnimation; quit the host when the system says the saver is stopping.
    if (!small) {
        [NSDistributedNotificationCenter.defaultCenter addObserver:self
            selector:@selector(saverWillStop:) name:@"com.apple.screensaver.willstop" object:nil];
    }
    return self;
}

// The bundled page is the only document this view may show.
- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action
                                                     decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = action.request.URL, *page = [[NSBundle bundleForClass:self.class] URLForResource:@"index" withExtension:@"html"];
    BOOL ours = url.isFileURL && page && [url.URLByStandardizingPath.path isEqualToString:page.URLByStandardizingPath.path];
    decisionHandler(ours ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)saverWillStop:(NSNotification *)note {
    if (@available(macOS 14.0, *)) exit(0);
}

- (NSView *)hitTest:(NSPoint)point { return nil; }   // input belongs to the system, not the page
- (BOOL)hasConfigureSheet { return YES; }

static const CGFloat kLabelW = 104, kLeft = 14, kFieldX = 126, kFieldW = 300, kSheetW = 450;

- (void)label:(NSString *)text y:(CGFloat)y in:(NSView *)view {
    NSTextField *l = [NSTextField labelWithString:text];
    l.frame = NSMakeRect(kLeft, y, kLabelW, 20);
    l.alignment = NSTextAlignmentRight;
    [view addSubview:l];
}
- (NSPopUpButton *)popup:(NSArray<NSString *> *)titles y:(CGFloat)y in:(NSView *)view {
    NSPopUpButton *p = [[NSPopUpButton alloc] initWithFrame:NSMakeRect(kFieldX - 2, y - 5, kFieldW + 4, 28) pullsDown:NO];
    [p addItemsWithTitles:titles];
    [view addSubview:p];
    return p;
}
- (NSTextField *)field:(CGFloat)x width:(CGFloat)w y:(CGFloat)y hint:(NSString *)hint in:(NSView *)view {
    NSTextField *f = [[NSTextField alloc] initWithFrame:NSMakeRect(x, y - 2, w, 24)];
    f.placeholderString = hint;
    [view addSubview:f];
    return f;
}

// A slider with its percentage beside it.
- (NSSlider *)slider:(double)lo to:(double)hi action:(SEL)action value:(NSTextField * __strong *)valueOut y:(CGFloat)y in:(NSView *)view {
    NSSlider *s = [NSSlider sliderWithValue:lo minValue:lo maxValue:hi target:self action:action];
    s.frame = NSMakeRect(kFieldX, y - 3, kFieldW - 58, 26);
    [view addSubview:s];
    NSTextField *v = [NSTextField labelWithString:@""];
    v.frame = NSMakeRect(kFieldX + kFieldW - 50, y, 52, 20);
    [view addSubview:v];
    *valueOut = v;
    return s;
}
// "Show" checkbox on the left, a position pop-up on the right.
- (NSButton *)showRow:(NSString *)label popup:(NSPopUpButton * __strong *)popupOut y:(CGFloat)y in:(NSView *)view {
    [self label:label y:y in:view];
    NSButton *b = [NSButton checkboxWithTitle:@"Show" target:nil action:nil];
    b.frame = NSMakeRect(kFieldX, y, 70, 20);
    [view addSubview:b];
    NSPopUpButton *p = [[NSPopUpButton alloc] initWithFrame:NSMakeRect(kFieldX + 78, y - 5, kFieldW - 76, 28) pullsDown:NO];
    [p addItemsWithTitles:PosTitles()];
    [view addSubview:p];
    *popupOut = p;
    return b;
}

- (NSWindow *)configureSheet {
    if (!self.sheet) {
        CGFloat h = 730, y = h - 44;
        NSWindow *w = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, kSheetW, h)
                                                  styleMask:NSWindowStyleMaskTitled
                                                    backing:NSBackingStoreBuffered defer:NO];
        w.releasedWhenClosed = NO;
        NSView *v = w.contentView;
        NSTextField *tmp = nil;
        NSPopUpButton *pop = nil;

        [self label:@"Scene" y:y in:v];  self.scenePopup = [self popup:SceneTitles() y:y in:v];  y -= 32;
        [self label:@"Theme" y:y in:v];  self.themePopup = [self popup:ThemeTitles() y:y in:v];  y -= 32;
        [self label:@"Speed" y:y in:v];
        self.speedSlider = [self slider:25 to:200 action:@selector(slidersMoved:) value:&tmp y:y in:v];  self.speedValue = tmp;  y -= 32;
        [self label:@"Whale activity" y:y in:v];
        self.activitySlider = [self slider:0 to:100 action:@selector(slidersMoved:) value:&tmp y:y in:v];  self.activityValue = tmp;  y -= 38;

        self.clockCheck = [self showRow:@"Clock" popup:&pop y:y in:v];  self.clockPosPopup = pop;  y -= 30;
        [self label:@"Clock size" y:y in:v];
        self.clockSlider = [self slider:40 to:250 action:@selector(clockMoved:) value:&tmp y:y in:v];  self.clockValue = tmp;  y -= 30;
        [self label:@"Brightness" y:y in:v];
        self.clockGlowSlider = [self slider:20 to:160 action:@selector(slidersMoved:) value:&tmp y:y in:v];  self.clockGlowValue = tmp;  y -= 38;

        self.infoCheck = [self showRow:@"Almanac" popup:&pop y:y in:v];  self.infoPosPopup = pop;  y -= 30;
        [self label:@"Almanac size" y:y in:v];
        self.infoSlider = [self slider:50 to:250 action:@selector(slidersMoved:) value:&tmp y:y in:v];  self.infoValue = tmp;  y -= 30;
        [self label:@"Brightness" y:y in:v];
        self.glowSlider = [self slider:20 to:160 action:@selector(slidersMoved:) value:&tmp y:y in:v];  self.glowValue = tmp;  y -= 34;

        [self label:@"Lines" y:y in:v];
        NSMutableArray<NSButton *> *checks = [NSMutableArray array];
        for (NSUInteger i = 0; i < LineTitles().count; i++) {
            NSButton *b = [NSButton checkboxWithTitle:LineTitles()[i] target:nil action:nil];
            b.frame = NSMakeRect(kFieldX + (CGFloat)(i % 2) * 152, y, 150, 20);   // two columns
            [v addSubview:b];
            [checks addObject:b];
            if (i % 2 == 1 || i == LineTitles().count - 1) y -= 23;
        }
        self.lineChecks = checks;
        y -= 10;

        [self label:@"Place" y:y in:v];
        self.placeField = [self field:kFieldX width:210 y:y hint:@"ZIP, or city and state" in:v];
        NSButton *find = [NSButton buttonWithTitle:@"Find" target:self action:@selector(findPlace:)];
        find.frame = NSMakeRect(kFieldX + 218, y - 4, 82, 28);
        [v addSubview:find];
        y -= 22;
        self.placeNote = [NSTextField labelWithString:@"Fills in the boxes below. All blank: Carmel River Beach."];
        self.placeNote.frame = NSMakeRect(kFieldX, y, kFieldW, 17);
        self.placeNote.font = [NSFont systemFontOfSize:11];
        self.placeNote.textColor = NSColor.secondaryLabelColor;
        self.placeNote.lineBreakMode = NSLineBreakByTruncatingTail;
        [v addSubview:self.placeNote];
        y -= 28;
        [self label:@"Latitude" y:y in:v];
        self.latField = [self field:kFieldX width:96 y:y hint:@"e.g. 40.71" in:v];
        NSTextField *lonLabel = [NSTextField labelWithString:@"Longitude"];
        lonLabel.frame = NSMakeRect(kFieldX + 108, y, 72, 20);
        [v addSubview:lonLabel];
        self.lonField = [self field:kFieldX + 184 width:116 y:y hint:@"e.g. -74.01" in:v];
        y -= 32;
        [self label:@"Tide station" y:y in:v];
        self.stationField = [self field:kFieldX width:96 y:y hint:@"NOAA id" in:v];
        NSTextField *riverLabel = [NSTextField labelWithString:@"River gauge"];
        riverLabel.frame = NSMakeRect(kFieldX + 108, y, 76, 20);
        [v addSubview:riverLabel];
        self.riverField = [self field:kFieldX + 184 width:116 y:y hint:@"USGS, optional" in:v];
        y -= 34;

        [self label:@"Light" y:y in:v];
        self.worldCheck = [NSButton checkboxWithTitle:@"Follow the real sun and moon" target:nil action:nil];
        self.worldCheck.frame = NSMakeRect(kFieldX, y, kFieldW, 20);
        [v addSubview:self.worldCheck];
        y -= 32;

        [self label:@"Dim" y:y in:v];  self.dimPopup = [self popup:DimTitles() y:y in:v];  y -= 32;
        [self label:@"Dim to" y:y in:v];
        self.dimSlider = [self slider:10 to:100 action:@selector(slidersMoved:) value:&tmp y:y in:v];  self.dimValue = tmp;

        NSButton *done = [NSButton buttonWithTitle:@"Done" target:self action:@selector(closeSheet:)];
        done.frame = NSMakeRect(kSheetW - 112, 14, 92, 32);
        done.keyEquivalent = @"\r";
        [v addSubview:done];
        NSButton *cancel = [NSButton buttonWithTitle:@"Cancel" target:self action:@selector(cancelSheet:)];
        cancel.frame = NSMakeRect(kSheetW - 208, 14, 92, 32);
        cancel.keyEquivalent = @"\033";
        [v addSubview:cancel];
        self.sheet = w;
    }
    ScreenSaverDefaults *d = Prefs();
    [self.scenePopup selectItemAtIndex:(NSInteger)[SceneIDs() indexOfObject:Pick(SavedScene(d), SceneIDs(), @"bloom")]];
    [self.themePopup selectItemAtIndex:(NSInteger)[ThemeIDs() indexOfObject:Pick([d stringForKey:@"theme"], ThemeIDs(), @"dark")]];
    [self.dimPopup selectItemAtIndex:(NSInteger)[DimIDs() indexOfObject:Pick([d stringForKey:@"dim"], DimIDs(), @"off")]];
    [self.clockPosPopup selectItemAtIndex:(NSInteger)[PosIDs() indexOfObject:Pick([d stringForKey:@"clockpos"], PosIDs(), @"")]];
    [self.infoPosPopup selectItemAtIndex:(NSInteger)[PosIDs() indexOfObject:Pick([d stringForKey:@"infopos"], PosIDs(), @"")]];
    self.clockSlider.integerValue = MAX(40, MIN(250, [d integerForKey:@"clock"]));
    self.dimSlider.integerValue = MAX(10, MIN(100, [d integerForKey:@"dimlevel"]));
    self.speedSlider.integerValue = MAX(25, MIN(200, [d integerForKey:@"speed"]));
    self.activitySlider.integerValue = MAX(0, MIN(100, [d integerForKey:@"activity"]));
    self.infoSlider.integerValue = MAX(50, MIN(250, [d integerForKey:@"infosize"]));
    self.clockGlowSlider.integerValue = MAX(20, MIN(160, [d integerForKey:@"clockbright"]));
    self.glowSlider.integerValue = MAX(20, MIN(160, [d integerForKey:@"infobright"]));
    self.clockCheck.state = [d boolForKey:@"clockon"] ? NSControlStateValueOn : NSControlStateValueOff;
    self.infoCheck.state = [d boolForKey:@"infoon"] ? NSControlStateValueOn : NSControlStateValueOff;
    [self clockMoved:nil];
    [self slidersMoved:nil];
    NSArray<NSString *> *shown = [[d stringForKey:@"lines"] componentsSeparatedByString:@","];
    for (NSUInteger i = 0; i < self.lineChecks.count; i++)
        self.lineChecks[i].state = [shown containsObject:LineIDs()[i]] ? NSControlStateValueOn : NSControlStateValueOff;
    self.latField.stringValue = Coordinate([d stringForKey:@"lat"], 90, @"");
    self.lonField.stringValue = Coordinate([d stringForKey:@"lon"], 180, @"");
    self.stationField.stringValue = Station([d stringForKey:@"station"]);
    self.riverField.stringValue = Gauge([d stringForKey:@"river"]);
    self.worldCheck.state = [d boolForKey:@"world"] ? NSControlStateValueOn : NSControlStateValueOff;
    return self.sheet;
}

// The page does the looking up, as it does in a browser. What comes back is checked again here before it goes in the boxes.
- (void)findPlace:(id)sender {
    NSString *q = [self.placeField.stringValue stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
    if (!q.length) return;
    self.placeNote.stringValue = @"Looking\u2026";
    __weak typeof(self) me = self;
    [self.web callAsyncJavaScript:@"return await DRIFTGLASS.findPlace(q);" arguments:@{@"q": q} inFrame:nil
                   inContentWorld:WKContentWorld.pageWorld completionHandler:^(id result, NSError *error) {
        NSDictionary *r = [result isKindOfClass:NSDictionary.class] ? result : nil;
        NSString *lat = Coordinate([r[@"lat"] description], 90, @""), *lon = Coordinate([r[@"lon"] description], 180, @"");
        if (error || !lat.length || !lon.length) {
            NSString *why = [r[@"error"] isKindOfClass:NSString.class] ? r[@"error"] : @"The lookup did not work. Enter the boxes below by hand.";
            me.placeNote.stringValue = why;
            return;
        }
        NSString *station = Station([r[@"station"] description]), *tides = [r[@"stationName"] description];
        me.latField.stringValue = lat;
        me.lonField.stringValue = lon;
        me.stationField.stringValue = station;
        me.placeNote.stringValue = [NSString stringWithFormat:@"%@. %@", [r[@"label"] description],
                                    station.length ? [@"Tides: " stringByAppendingString:tides] : @"No tide station near."];
    }];
}

static NSInteger Step5(NSSlider *s) { return (s.integerValue + 2) / 5 * 5; }
- (void)slidersMoved:(id)sender {
    self.speedValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)Step5(self.speedSlider)];
    self.activityValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)Step5(self.activitySlider)];
    self.infoValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)Step5(self.infoSlider)];
    self.clockGlowValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)Step5(self.clockGlowSlider)];
    self.glowValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)Step5(self.glowSlider)];
    self.dimValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)Step5(self.dimSlider)];
}
- (void)clockMoved:(id)sender {
    NSInteger pct = (self.clockSlider.integerValue + 2) / 5 * 5;
    self.clockValue.stringValue = [NSString stringWithFormat:@"%ld%%", (long)pct];
    if (sender) [self.web evaluateJavaScript:[NSString stringWithFormat:@"window.DRIFTGLASS&&DRIFTGLASS.apply('clock',%ld)", (long)pct]
                           completionHandler:nil];
}
- (void)endSheet {
    if (self.sheet.sheetParent) [self.sheet.sheetParent endSheet:self.sheet];
    else { [NSApp endSheet:self.sheet]; [self.sheet orderOut:nil]; }
}
- (void)cancelSheet:(id)sender {
    [self.web evaluateJavaScript:[NSString stringWithFormat:@"window.DRIFTGLASS&&DRIFTGLASS.apply('clock',%ld)",
                                  (long)[Prefs() integerForKey:@"clock"]] completionHandler:nil];
    [self endSheet];
}

- (void)closeSheet:(id)sender {
    ScreenSaverDefaults *d = Prefs();
    NSString *scene = SceneIDs()[(NSUInteger)MAX(0, self.scenePopup.indexOfSelectedItem)];
    NSString *theme = ThemeIDs()[(NSUInteger)MAX(0, self.themePopup.indexOfSelectedItem)];
    NSString *dim = DimIDs()[(NSUInteger)MAX(0, self.dimPopup.indexOfSelectedItem)];
    NSInteger clock = Step5(self.clockSlider), dimLevel = Step5(self.dimSlider), speed = Step5(self.speedSlider), infoSize = Step5(self.infoSlider);
    BOOL clockOn = self.clockCheck.state == NSControlStateValueOn, infoOn = self.infoCheck.state == NSControlStateValueOn;
    NSString *clockPos = PosIDs()[(NSUInteger)MAX(0, self.clockPosPopup.indexOfSelectedItem)];
    NSString *infoPos = PosIDs()[(NSUInteger)MAX(0, self.infoPosPopup.indexOfSelectedItem)];
    NSMutableArray<NSString *> *lines = [NSMutableArray array];
    for (NSUInteger i = 0; i < self.lineChecks.count; i++)
        if (self.lineChecks[i].state == NSControlStateValueOn) [lines addObject:LineIDs()[i]];
    NSString *show = [lines componentsJoinedByString:@","];
    // an emptied field clears the value; anything unreadable keeps the previous one
    NSString *lat = Coordinate(self.latField.stringValue, 90, self.latField.stringValue.length ? Coordinate([d stringForKey:@"lat"], 90, @"") : @"");
    NSString *lon = Coordinate(self.lonField.stringValue, 180, self.lonField.stringValue.length ? Coordinate([d stringForKey:@"lon"], 180, @"") : @"");
    NSString *station = Station(self.stationField.stringValue), *river = Gauge(self.riverField.stringValue);
    BOOL world = self.worldCheck.state == NSControlStateValueOn;
    BOOL sceneChanged = ![scene isEqualToString:Pick(SavedScene(d), SceneIDs(), @"bloom")];
    [d setObject:scene forKey:@"scene"];
    [d setObject:theme forKey:@"theme"];
    [d setInteger:clock forKey:@"clock"];
    [d setObject:show forKey:@"lines"];
    [d setObject:lat forKey:@"lat"];
    [d setObject:lon forKey:@"lon"];
    [d setObject:station forKey:@"station"];
    [d setObject:river forKey:@"river"];
    [d setBool:world forKey:@"world"];
    [d setObject:dim forKey:@"dim"];
    [d setInteger:dimLevel forKey:@"dimlevel"];
    [d setInteger:speed forKey:@"speed"];
    [d setInteger:Step5(self.activitySlider) forKey:@"activity"];
    [d setInteger:infoSize forKey:@"infosize"];
    [d setInteger:Step5(self.glowSlider) forKey:@"infobright"];
    [d setInteger:Step5(self.clockGlowSlider) forKey:@"clockbright"];
    [d setBool:clockOn forKey:@"clockon"];
    [d setBool:infoOn forKey:@"infoon"];
    [d setObject:clockPos forKey:@"clockpos"];
    [d setObject:infoPos forKey:@"infopos"];
    [d synchronize];
    NSMutableString *js = [NSMutableString stringWithString:@"if(window.DRIFTGLASS){var A=DRIFTGLASS.apply;"];
    if (sceneChanged) [js appendFormat:@"A('scene','%@');", scene];
    [js appendFormat:@"A('theme','%@');A('clock',%ld);A('show','%@');A('lat','%@');A('lon','%@');A('station','%@');A('river','%@');A('world','%@');A('dim','%@');A('dimlevel',%ld);}",
        theme, (long)clock, show, lat, lon, station, river, world ? @"1" : @"0", dim, (long)dimLevel];
    [js insertString:[NSString stringWithFormat:@"A('activity',%ld);A('infobright',%ld);A('clockbright',%ld);", (long)Step5(self.activitySlider), (long)Step5(self.glowSlider), (long)Step5(self.clockGlowSlider)] atIndex:js.length - 1];
    [js insertString:[NSString stringWithFormat:@"A('speed',%ld);A('infosize',%ld);A('clockon','%@');A('infoon','%@');A('clockpos','%@');A('infopos','%@');",
                      (long)speed, (long)infoSize, clockOn ? @"1" : @"0", infoOn ? @"1" : @"0", clockPos, infoPos]
             atIndex:js.length - 1];
    [self.web evaluateJavaScript:js completionHandler:nil];
    [self endSheet];
}

@end
