"""Qualify an existing loopback production docs build with Playwright Chromium."""

import argparse
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import Error, expect, sync_playwright

GALLERY = {
    "Featured project": "/playground/github/repo",
    "Latest article": "/playground/rss/latest",
    "Contribution activity": "/playground/github/contributions",
    "Coding activity": "/playground/wakatime/coding",
}
VIEWPORTS = (320, 390, 768, 1280)


def check_reflow(page, width):
    geometry = page.evaluate("""() => {
      const actual = document.documentElement.scrollWidth;
      const offenders = [];
      if (actual > innerWidth) {
        for (const node of document.body.querySelectorAll('*')) {
          const right = node.getBoundingClientRect().right;
          if (right > innerWidth + 1) {
            const label = node.getAttribute('data-slot') || node.id || node.tagName;
            if (!offenders.some((entry) => entry[0] === label)) {
              offenders.push([label, Math.round(right)]);
            }
          }
        }
      }
      return {actual, offenders: offenders.slice(0, 12)};
    }""")
    if geometry["actual"] > width:
        raise AssertionError(f"{width}px viewport overflow: {geometry}")


def check_theme_picker(page):
    picker = page.get_by_role("combobox", name="Search themes")
    picker.focus()
    picker.press("ArrowDown")
    expect(picker).to_have_attribute("aria-expanded", "true")
    target = picker.get_attribute("aria-activedescendant")
    assert target, "theme picker selected no active option after ArrowDown"
    picker.press("Enter")
    expect(picker).to_have_attribute("aria-expanded", "false")
    expect(picker).to_be_focused()


def check_showcase(page, base, width, theme):
    response = page.goto(f"{base}/generate/showcase", wait_until="load")
    assert response and response.ok
    gallery = page.get_by_role("region", name="Profile card showcase")
    expect(gallery.get_by_role("article")).to_have_count(len(GALLERY))
    for title, href in GALLERY.items():
        article = gallery.get_by_role("article").filter(
            has=page.get_by_role("heading", name=title)
        )
        expect(
            article.get_by_role("link", name=f"Configure {title.lower()}")
        ).to_have_attribute("href", href)
        summary = article.locator("p").inner_text()
        assert re.search(r"\d", summary), (
            f"{title} needs readable sample values or dates"
        )
        image = article.locator("picture img")
        expect(image).to_be_visible()
        sizes = image.evaluate("""image => ({
          width: image.naturalWidth, height: image.naturalHeight,
          polarity: image.currentSrc === image.src ? 'light' : 'dark',
        })""")
        assert sizes == {"width": 480, "height": 160, "polarity": theme}, (title, sizes)
    expect(gallery.get_by_role("link", name="All widgets")).to_have_attribute(
        "href", "/generate/catalog"
    )
    check_reflow(page, width)


def check_playground(page, base, width):
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {value: {
      async writeText(value) { window.profileBitsCopied = value; }
    }});""")
    with page.expect_response(
        lambda result: (
            urlsplit(result.url).path == "/api/preview"
            and result.request.method == "POST"
        )
    ) as response_info:
        navigation = page.goto(f"{base}/playground/github/demo", wait_until="load")
        assert navigation and navigation.ok
    response = response_info.value
    assert response.ok, f"POST preview returned {response.status}"
    assert response.headers.get("cache-control") == "no-store"
    assert response.request.post_data_json["user"] == ""
    data = response.json()
    assert data["provenance"] == "fixture"
    assert [file["filename"] for file in data["files"]] == ["demo.svg"]
    stage = page.locator('[data-slot="preview-stage"]')
    expect(stage).to_have_attribute("aria-busy", "false")
    layout = stage.get_by_role("tab", name="Layout")
    layout.focus()
    layout.press("ArrowRight")
    expect(stage.get_by_role("tab", name="README")).to_have_attribute(
        "aria-selected", "true"
    )
    download_link = stage.get_by_role("link", name="Download demo.svg")
    with page.expect_download() as pending:
        download_link.click()
    download = pending.value
    assert download.suggested_filename == "demo.svg"
    assert b"<svg" in download.path().read_bytes()
    code = page.get_by_role("region", name="Playground copy targets")
    expected = code.locator("pre:visible").inner_text()
    code.get_by_role("button", name="Copy", exact=True).click()
    expect(code.get_by_role("button", name="Copied", exact=True)).to_be_visible()
    assert page.evaluate("window.profileBitsCopied") == expected
    check_theme_picker(page)
    check_reflow(page, width)


def check_pinned_projects(page, base):
    navigation = page.goto(f"{base}/playground/github/top-repos", wait_until="load")
    assert navigation and navigation.ok
    picker = page.get_by_label("Project selection")
    expect(picker).to_have_value("stars")

    def pinned_preview(response):
        if (
            urlsplit(response.url).path != "/api/preview"
            or response.request.method != "POST"
        ):
            return False
        options = response.request.post_data_json.get("options", {})
        return options.get("top-repos", {}).get("source") == "pinned"

    picker.select_option("pinned")
    with page.expect_response(pinned_preview) as pending:
        page.get_by_role("button", name="Generate", exact=True).click()
    response = pending.value
    assert response.ok, f"POST pinned preview returned {response.status}"
    assert response.headers.get("cache-control") == "no-store"
    assert response.request.post_data_json["user"] == ""
    data = response.json()
    assert data["provenance"] == "fixture"
    assert [file["filename"] for file in data["files"]] == ["top-repos.svg"]
    code = page.get_by_role("region", name="Playground copy targets")
    code.get_by_role("tab", name="Config (.github/profile-bits.yml)").click()
    expect(code.locator("pre:visible")).to_contain_text("top-repos:")
    expect(code.locator("pre:visible")).to_contain_text("source: pinned")
    expect(page.get_by_role("link", name="Download top-repos.svg")).to_be_visible()
    page.reload(wait_until="load")
    expect(picker).to_have_value("pinned")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "base", help="running production docs in the server's PREVIEW_ALLOWED_ORIGINS"
    )
    parser.add_argument(
        "--executable", help="path to an existing Chromium or Chrome binary"
    )
    parser.add_argument(
        "--artifact-dir", type=Path, help="save screenshots only for failed checks"
    )
    args = parser.parse_args()
    origin = urlsplit(args.base)
    if (
        origin.scheme != "http"
        or origin.hostname not in {"localhost", "127.0.0.1", "::1"}
        or origin.username
        or origin.password
        or origin.path not in {"", "/"}
        or origin.query
        or origin.fragment
    ):
        parser.error("base must be an HTTP loopback origin")
    base = f"{origin.scheme}://{origin.netloc}"
    failures = []

    def isolate(route):
        request = urlsplit(route.request.url)
        if request.scheme in {"data", "blob"} or (request.scheme, request.netloc) == (
            origin.scheme,
            origin.netloc,
        ):
            route.continue_()
        else:
            route.abort()

    cases = [
        ("showcase", theme, width) for theme in ("light", "dark") for width in VIEWPORTS
    ]
    cases.extend(("playground", "light", width) for width in (320, 1280))
    cases.append(("pinned-projects", "light", 1280))
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.executable)
        for route, theme, width in cases:
            context = browser.new_context(
                viewport={"width": width, "height": 960},
                color_scheme=theme,
                accept_downloads=True,
                service_workers="block",
            )
            context.set_default_timeout(7_000)
            context.route("**/*", isolate)
            page = context.new_page()
            name = f"{route}-{theme}-{width}"
            try:
                if route == "showcase":
                    check_showcase(page, base, width, theme)
                    print(
                        f"ok: {name} accessible sections, image dimensions and reflow"
                    )
                elif route == "playground":
                    check_playground(page, base, width)
                    print(
                        f"ok: {name} keyboard, fixture POST, SVG download and clipboard"
                    )
                else:
                    check_pinned_projects(page, base)
                    print(
                        f"ok: {name} pinned fixture, YAML, matching filename and permalink reload"
                    )
            except (AssertionError, Error) as error:
                failures.append(f"{name}: {error}")
                capture_failure(page, args.artifact_dir, name)
            finally:
                context.close()
        browser.close()
    if failures:
        raise SystemExit("\n".join(failures))


def capture_failure(page, artifact_dir, name):
    if artifact_dir is not None:
        artifact_dir.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=artifact_dir / f"{name}.png", full_page=True)


if __name__ == "__main__":
    main()
