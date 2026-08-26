const puppeteer = require('puppeteer');
const fs = require('fs');

const routes = [
  '/',
  '/approval-requests',
  '/my-requests',
  '/notifications',
  '/users',
  '/roles',
  '/products',
  '/categories',
  '/units',
  '/suppliers',
  '/warehouses',
  '/purchase-requests',
  '/purchase-orders',
  '/receiving',
  '/transfers',
  '/returns',
  '/waste',
  '/stock-counts',
  '/batches',
  '/inventory',
  '/daily-closing',
  '/menus',
  '/recipes',
  '/meal-attendance',
  '/meal-requests',
  '/reservations',
  '/reports',
  '/settings',
  '/audit-log'
];

const viewports = [
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 834, height: 1194 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
];

(async () => {
  const browser = await puppeteer.launch({ 
    headless: 'new', 
    args: ['--no-sandbox', '--disable-setuid-sandbox'] 
  });
  const page = await browser.newPage();
  
  console.log('Logging in...');
  await page.goto('http://localhost:5173/login');
  
  try {
    await page.waitForSelector('input#username', { timeout: 5000 });
    await page.type('input#username', 'admin');
    await page.type('input#password', 'admin');
    await page.click('button[type="submit"]');
    await new Promise(r => setTimeout(r, 2000));
  } catch(e) {
    console.log('Login form not found or already logged in.', e.message);
  }

  const results = [];
  let failCount = 0;

  for (let route of routes) {
    console.log(`\nTesting route: ${route}`);
    let url = `http://localhost:5173${route}`;
    await page.goto(url, { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1000));
    
    for (let vp of viewports) {
      await page.setViewport(vp);
      await new Promise(r => setTimeout(r, 300));

      const evaluation = await page.evaluate(() => {
        const scrollWidth = document.documentElement.scrollWidth;
        const clientWidth = document.documentElement.clientWidth;
        const hasPageOverflow = scrollWidth > clientWidth;
        
        let offendingElements = [];
        
        if (hasPageOverflow) {
          const allElements = document.querySelectorAll('*');
          for (let el of allElements) {
            if (['SCRIPT', 'STYLE', 'META', 'HEAD', 'LINK', 'SVG', 'PATH'].includes(el.tagName)) continue;
            
            const rect = el.getBoundingClientRect();
            if (rect.right > clientWidth + 2 && rect.width > 0) {
              
              let isIntentionalScrollContainer = false;
              if (window.getComputedStyle(el).overflowX === 'auto' || window.getComputedStyle(el).overflowX === 'scroll') {
                 isIntentionalScrollContainer = true;
              }

              offendingElements.push({
                tagName: el.tagName,
                className: typeof el.className === 'string' ? el.className : '',
                id: el.id,
                text: el.innerText ? el.innerText.substring(0, 30).replace(/\n/g, ' ') : '',
                bounds: { right: rect.right, width: rect.width },
                isIntentionalScrollContainer
              });
            }
          }
        }
        
        return {
          hasPageOverflow,
          scrollWidth,
          clientWidth,
          offendingElements: offendingElements.slice(0, 20)
        };
      });

      if (evaluation.hasPageOverflow) {
        failCount++;
        console.log(`[FAIL] ${vp.width}x${vp.height} | Overflow: ${evaluation.scrollWidth} > ${evaluation.clientWidth}`);
      }
      
      results.push({
        route,
        viewport: vp,
        hasPageOverflow: evaluation.hasPageOverflow,
        scrollWidth: evaluation.scrollWidth,
        clientWidth: evaluation.clientWidth,
        offendingElements: evaluation.offendingElements
      });
    }
  }

  await browser.close();
  
  fs.writeFileSync('responsive_audit_results.json', JSON.stringify(results, null, 2));
  console.log(`\nAudit Complete! Found horizontal overflow in ${failCount} viewport configurations.`);
})();
