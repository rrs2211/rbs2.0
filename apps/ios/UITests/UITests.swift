import XCTest

final class UITests: XCTestCase {
    private func start(_ args: [String] = ["-skipDoors"]) -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication(); app.launchArguments = args; app.launch(); return app
    }
    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }

    func testDoorsOpenOntoHome() {
        let app = start([]); shot("0-doors")
        let staff = app.buttons["Staff"]
        XCTAssertTrue(staff.waitForExistence(timeout: 10))
        expectation(for: NSPredicate(format: "hittable == true"), evaluatedWith: staff); waitForExpectations(timeout: 10)
        shot("1-home")
        XCTAssertFalse(app.buttons["Client"].exists)
    }
    func testStaffOpensTaskHub() {
        let app = start(); app.buttons["Staff"].tap()
        XCTAssertTrue(app.webViews.secureTextFields.firstMatch.waitForExistence(timeout: 40)); shot("5-taskhub")
        sleep(5) // TaskHub draws its sign-in page again once its sign-in check finishes, which can swallow an early tap.
        app.webViews.links["← Back to One RB Shah"].coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        sleep(3); shot("9-after-back")
        let visitor = app.buttons["Visitor"]
        expectation(for: NSPredicate(format: "hittable == true"), evaluatedWith: visitor); waitForExpectations(timeout: 15)
    }
    func testVisitorOpensWebsite() {
        let app = start(); app.buttons["Visitor"].tap()
        XCTAssertTrue(app.webViews.links.firstMatch.waitForExistence(timeout: 40)); sleep(5); shot("6-website")
    }
    func testReminder() {
        let app = start(); app.tabBars.buttons["Due dates"].tap()
        let bell = app.buttons["Remind me the day before"].firstMatch
        XCTAssertTrue(bell.waitForExistence(timeout: 15)); shot("2-dates"); bell.tap()
        let allow = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["Allow"]
        if allow.waitForExistence(timeout: 8) { allow.tap() }
        XCTAssertTrue(app.buttons["Remove reminder"].firstMatch.waitForExistence(timeout: 10))
        app.terminate(); app.launch(); app.tabBars.buttons["Due dates"].tap()
        XCTAssertTrue(app.buttons["Remove reminder"].firstMatch.waitForExistence(timeout: 10))
    }
    func testToolsAndMore() {
        let app = start(); app.tabBars.buttons["Tools"].tap(); shot("3-tools")
        app.buttons["Loan EMI"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Each month, ₹25,357"].waitForExistence(timeout: 10)); shot("4-emi")
        app.tabBars.buttons["More"].tap(); shot("7-more")
        app.buttons["Delete my account"].tap()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 20)); sleep(4); shot("8-delete")
    }
}
