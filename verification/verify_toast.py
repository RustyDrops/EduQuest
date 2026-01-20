
import re
from playwright.sync_api import Page, expect, sync_playwright

def verify_toast_notification(page: Page):
    # 1. Arrange: Go to the app
    page.goto("http://localhost:3000")

    # Wait for the app to load
    page.wait_for_load_state("networkidle")

    # 2. Act: Navigate to Student Portal
    # Click "Student Portal" button
    page.get_by_text("Student Portal", exact=True).click()

    # Wait for Student Portal to load (Look for "Design Your Hero" text)
    expect(page.get_by_text("Design Your Hero")).to_be_visible()

    # Open Teacher Menu
    page.get_by_text("Prototype Tools").click()

    # Wait for menu to open
    expect(page.get_by_text("Select Student")).to_be_visible()

    # Select a student to enable the "Force Unlock Adventure" button
    # The radio inputs have names "studentSelect"
    page.locator('input[name="studentSelect"]').first.click()

    # Click "Force Unlock Adventure"
    # This should trigger the Toast because no manifest is loaded (we went straight to student portal)
    page.get_by_text("Force Unlock Adventure").click()

    # 3. Assert: Verify Toast appears
    # The toast text is "No lesson manifest is available to unlock."
    toast_locator = page.get_by_text("No lesson manifest is available to unlock.")
    expect(toast_locator).to_be_visible()

    # 4. Screenshot
    page.screenshot(path="/home/jules/verification/toast_notification.png")

if __name__ == "__main__":
    with sync_playwright() as p:
        # Launch browser
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            verify_toast_notification(page)
        except Exception as e:
            print(f"Error: {e}")
            page.screenshot(path="/home/jules/verification/error.png")
        finally:
            browser.close()
