import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({headless:true})
try {
  const page = await browser.newPage({viewport:{width:390,height:844}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://localhost:8788/api/account/sign-in')
  await page.getByRole('heading',{name:'NHIH Staff Access'}).waitFor()
  // Use a synthetic page so the real Staff Access CSP is tested without a staff session.
  const presentationPage = '/api/account/workspace/test/live/page/test/1'
  await page.route('**' + presentationPage, route => route.fulfill({
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMQVDIGAACuAGcVHqFfAAAAAElFTkSuQmCC', 'base64'),
  }))
  assert.equal(await page.evaluate(async src => {
    const image = new Image()
    image.src = src
    try {
      await image.decode()
      return image.naturalWidth
    } catch {
      return 0
    }
  }, presentationPage), 1, 'Staff Access must allow loading its own presentation pages')
  await page.getByLabel('Username or Email',{exact:true}).fill('nonexistent-preview-user')
  await page.getByLabel('Password',{exact:true}).fill('InvalidPreviewPassword123')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.getByText('Incorrect username, email, or password.',{exact:true}).waitFor()
  assert.equal(await page.getByLabel('Password',{exact:true}).getAttribute('aria-invalid'),'true')
  assert.equal(await page.getByLabel('Password',{exact:true}).getAttribute('aria-describedby'),'passwordError')
  assert.equal(await page.locator('#profile').isVisible(),false)
  await page.goto('http://localhost:8788/api/account/activation')
  await page.getByText('Open a valid invitation link.').waitFor()
  assert.equal(await page.getByRole('button',{name:'Activate account'}).isEnabled(),false)
  assert.deepEqual(errors,[])
  console.log('PASS: mobile sign-in page, rejected invalid credentials, missing invitation guard, no browser script errors')
} finally { await browser.close() }
