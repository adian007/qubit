"""Run with disposable storage. Creates two accounts."""
import secrets
import sys
from playwright.sync_api import sync_playwright

url = "http://localhost:" + sys.argv[1] + "/"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    errors = []

    def member(username):
        page = b.new_page()
        page.set_default_timeout(8000)
        page.on("pageerror",lambda e: errors.append(e))
        page.goto(url+"#signup",wait_until="networkidle")
        page.fill("[name=username]",username)
        page.fill("[name=password]",secrets.token_hex(14))
        page.click("#access button")
        page.wait_for_selector("#identity")
        return page

    other = secrets.token_hex(7)
    owner = member(secrets.token_hex(7))
    editor = member(other)
    owner.click("nav a[href='#composer']")
    owner.click("#save")
    owner.fill("#saveForm [name=name]","Joint project")
    owner.click("#saveForm button")
    owner.click('button:text-is("Share")')
    owner.fill("[name=username]",other)
    owner.click('button:text-is("Invite editor")')
    owner.wait_for_selector('button:has-text("Remove '+other+'")')
    owner.click('button:text-is("Create link")')
    share = owner.input_value('[aria-label="Share link"]')
    assert share.startswith(url+'#shared/')
    guest = b.new_page()
    guest.goto(share)
    guest.click('button:text-is("Open a copy")')
    guest.wait_for_selector('.title:has-text("Joint project")')
    owner.keyboard.press("Escape")
    editor.click("nav a[href='#circuits']")
    editor.click(".entry button")
    editor.click('#add')
    owner.wait_for_selector('.stats:has-text("4 qubits")')
    owner.click('button:text-is("v2")')
    owner.click('.revision')
    owner.wait_for_selector('.stats:has-text("3 qubits")')
    editor.wait_for_selector('.stats:has-text("3 qubits")')
    owner.click('button:text-is("Code")')
    owner.wait_for_selector('.monaco-editor')
    owner.locator('input[type=file]').set_input_files(dict(name='test.qasm',mimeType='text/plain',buffer=b'OPENQASM 3;qubit[2] q;ry(pi) q[0];'))
    owner.click('button:text-is("Apply to circuit")')
    owner.wait_for_selector('.stats:has-text("2 qubits")')
    owner.wait_for_selector('#chart:has-text("100%")')
    owner.click('button:text-is("Analyze")')
    owner.click('button:text-is("Unitary")')
    owner.wait_for_selector('.heat')
    owner.keyboard.press('Escape')
    owner.keyboard.press('Control+k')
    owner.fill('[aria-label="Search commands"]','learn')
    owner.keyboard.press('Enter')
    owner.wait_for_selector('.lesson')
    assert not errors,errors
    print("Workspace collaboration, version restore, Monaco and analysis passed.")
