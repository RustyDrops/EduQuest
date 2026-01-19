from playwright.sync_api import sync_playwright

def verify_student_portal(page):
    # Navigate to the app (assuming default vite port 5173, adjust if needed)
    page.goto("http://localhost:5173")

    # Wait for the page to load
    page.wait_for_load_state("networkidle")

    page.screenshot(path="verification/debug_home.png")

    # The app might have a landing page or multiple portals.
    # Looking at App.tsx might help, but let's assume we need to navigate to Student Portal.
    # If the default page is a landing page with "Student Portal" button.

    # Try to find "Student Portal" text or link if we are not on it.
    if page.get_by_text("Student Portal").is_visible():
        page.get_by_text("Student Portal").click()
        page.wait_for_load_state("networkidle")

    page.screenshot(path="verification/debug_student_portal.png")

    # Click on "Teacher Menu" to open it
    # The text "Teacher Menu" is in a span, so we look for that or the button
    page.get_by_text("Teacher Menu").click()

    # Wait for the menu to appear
    page.wait_for_selector("text=Select Student")

    # Take a screenshot of the open menu with student list
    page.screenshot(path="verification/student_portal_teacher_menu.png")

    # Verify we see student names
    assert page.get_by_text("Alex Rivera").is_visible()

    # Select a student
    page.get_by_text("Alex Rivera").click()

    # Take another screenshot showing selection
    page.screenshot(path="verification/student_portal_selection.png")

    # Verify the "Force Unlock Adventure" button is now enabled (it was disabled before)
    # Note: checking if it is NOT disabled
    unlock_btn = page.get_by_role("button", name="Force Unlock Adventure")
    assert not unlock_btn.is_disabled()

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        try:
            verify_student_portal(page)
            print("Verification script completed successfully.")
        except Exception as e:
            print(f"Verification failed: {e}")
        finally:
            browser.close()
