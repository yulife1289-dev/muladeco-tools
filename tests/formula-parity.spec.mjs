import { test, expect } from '@playwright/test';

const SOURCE_BASE = 'https://muladeco-tools.vercel.app/';
const CANDIDATE_BASE = process.env.CANDIDATE_BASE_URL || 'http://127.0.0.1:4173/';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function urlFor(base, path) {
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return new URL(path, normalized).toString();
}

function normalize(text) {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/已加入 \d+ 筆品項.*$/g, '')
    .trim();
}

async function load(page, base, path) {
  await page.goto(urlFor(base, path), { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});
}

async function setFields(page, fields) {
  await page.evaluate(input => {
    for (const [id, value] of Object.entries(input)) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing field #${id}`);
      if (el.type === 'checkbox') {
        el.checked = Boolean(value);
      } else {
        el.value = String(value);
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, fields);
}

async function setRadio(page, id) {
  await page.evaluate(radioId => {
    const el = document.getElementById(radioId);
    if (!el) throw new Error(`Missing radio #${radioId}`);
    el.checked = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, id);
}

async function runGlobal(page, fn, ...args) {
  await page.evaluate(([name, callArgs]) => {
    if (typeof window[name] !== 'function') throw new Error(`Missing window.${name}`);
    window[name](...callArgs);
  }, [fn, args]);
}

async function selectByIndex(page, id, index) {
  await page.evaluate(([selectId, optionIndex]) => {
    const el = document.getElementById(selectId);
    if (!el) throw new Error(`Missing select #${selectId}`);
    if (!el.options[optionIndex]) throw new Error(`Missing option ${optionIndex} for #${selectId}`);
    el.selectedIndex = optionIndex;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, [id, index]);
}

async function textSnapshot(page, selectors) {
  return Object.fromEntries(await Promise.all(selectors.map(async selector => {
    const text = await page.locator(selector).evaluate(el => el.innerText || el.textContent || '');
    return [selector, normalize(text)];
  })));
}

async function parityCheck(browser, scenario) {
  const source = await browser.newPage();
  const candidate = await browser.newPage();
  try {
    await Promise.all([
      load(source, SOURCE_BASE, scenario.path),
      load(candidate, CANDIDATE_BASE, scenario.path)
    ]);

    await scenario.act(source);
    await scenario.act(candidate);
    await sleep(250);

    const [sourceText, candidateText] = await Promise.all([
      textSnapshot(source, scenario.selectors),
      textSnapshot(candidate, scenario.selectors)
    ]);
    expect(candidateText).toEqual(sourceText);
  } finally {
    await source.close();
    await candidate.close();
  }
}

const curtainSelectors = {
  cloth: ['#cl_total', '#cl_break', '#cl_meter', '#cl_money', '#cl_wage', '#cl_grand', '#cl_formula'],
  roman: ['#rm_total', '#rm_break', '#rm_meter', '#rm_money', '#rm_wagebase', '#rm_wage', '#rm_grand', '#rm_formula'],
  gka: ['#gka_area', '#gka_break', '#gka_total', '#gka_formula'],
  valance: ['#va_name', '#va_chi', '#va_rate', '#va_wage'],
  hd: ['#hd_money', '#hd_brandrows', '#hd_cost', '#hd_retail']
};

const wallpaperSelectors = ['#matCostNote', '#qtyNote', '#breakdown', '#grandTotal', '#ruleNote'];
const boardSelectors = ['#fabricNote', '#areaNote', '#breakdown', '#grandTotal'];

const scenarios = [
  {
    name: 'curtain 1 - vertical default',
    path: 'curtain/',
    selectors: curtainSelectors.cloth,
    act: async page => {
      await runGlobal(page, 'switchMode', 'cloth');
      await runGlobal(page, 'calcCloth');
    }
  },
  {
    name: 'curtain 2 - vertical priced double layer with discount',
    path: 'curtain/',
    selectors: curtainSelectors.cloth,
    act: async page => {
      await runGlobal(page, 'switchMode', 'cloth');
      await setFields(page, {
        cl_width: 520,
        cl_height: 320,
        cl_fabricwidth: 145,
        cl_unitprice: 850,
        cl_liningprice: 400,
        cl_disc_on: true,
        cl_disc_val: 1200
      });
      await selectByIndex(page, 'cl_wlayer', 1);
      await runGlobal(page, 'onDisc', 'cl');
      await runGlobal(page, 'calcCloth');
    }
  },
  {
    name: 'curtain 3 - roman basic priced',
    path: 'curtain/',
    selectors: curtainSelectors.roman,
    act: async page => {
      await runGlobal(page, 'switchMode', 'roman');
      await setFields(page, { rm_width: 180, rm_height: 200, rm_fabricwidth: 140, rm_unitprice: 680 });
      await runGlobal(page, 'calcRoman');
    }
  },
  {
    name: 'curtain 4 - roman double layer add-ons',
    path: 'curtain/',
    selectors: curtainSelectors.roman,
    act: async page => {
      await runGlobal(page, 'switchMode', 'roman');
      await setFields(page, {
        rm_width: 240,
        rm_height: 330,
        rm_fabricwidth: 145,
        rm_unitprice: 920,
        rm_layer: 'double',
        rm_liningprice: 400,
        rm_addbind: true,
        rm_addspecial: true
      });
      await runGlobal(page, 'calcRoman');
    }
  },
  {
    name: 'curtain 5 - gka kasa electric tier',
    path: 'curtain/',
    selectors: curtainSelectors.gka,
    act: async page => {
      await runGlobal(page, 'switchMode', 'gka');
      await runGlobal(page, 'setGkaModel', 'motor_roller');
      await setFields(page, { gka_width: 190, gka_height: 260, gka_tier: 'quality' });
      await runGlobal(page, 'calcGka');
    }
  },
  {
    name: 'curtain 6 - valance wage',
    path: 'curtain/',
    selectors: curtainSelectors.valance,
    act: async page => {
      await runGlobal(page, 'switchMode', 'valance');
      await setFields(page, { va_width: 360, va_style: 600 });
      await runGlobal(page, 'calcValance');
    }
  },
  {
    name: 'wallpaper 1 - plain wall default',
    path: 'wallpaper/',
    selectors: wallpaperSelectors,
    act: async page => {
      await setRadio(page, 'matpat_plain');
      await setFields(page, { wallW: 420, wallH: 270, deduct: 0, matPrice: 1200 });
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'wallpaper 2 - pattern wall no deduction',
    path: 'wallpaper/',
    selectors: wallpaperSelectors,
    act: async page => {
      await setRadio(page, 'matpat_pattern');
      await setFields(page, { wallW: 500, wallH: 285, deduct: 2.5, matPrice: 1600 });
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'wallpaper 3 - manual roll with moq and loss',
    path: 'wallpaper/',
    selectors: wallpaperSelectors,
    act: async page => {
      await setFields(page, {
        wallW: 360,
        wallH: 240,
        matUnit: 'roll',
        matPrice: 1800,
        matMoq: 2,
        matFw: 53,
        matRollLen: 1000,
        matLoss: 1
      });
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'wallpaper 4 - ping pricing and base type',
    path: 'wallpaper/',
    selectors: wallpaperSelectors,
    act: async page => {
      await setFields(page, { wallW: 620, wallH: 300, matUnit: 'ping', matPrice: 2100, baseType: 'seamless' });
      await runGlobal(page, 'typeChanged');
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'wallpaper 5 - discount enabled',
    path: 'wallpaper/',
    selectors: wallpaperSelectors,
    act: async page => {
      await setFields(page, {
        wallW: 520,
        wallH: 280,
        matUnit: 'm2',
        matPrice: 900,
        optDisc: true,
        discType: 'amount',
        discThr: 5000,
        discMode: 'amt',
        discVal: 800
      });
      await runGlobal(page, 'toggleDisc');
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'wallpaper 6 - prep, ceiling, and extra fees',
    path: 'wallpaper/',
    selectors: wallpaperSelectors,
    act: async page => {
      await setFields(page, {
        wallW: 480,
        wallH: 320,
        matUnit: 'm2',
        matPrice: 750,
        ceiling: 120,
        ceilOverlap: true,
        optPark: true,
        parkFee: 300,
        optTravel: true,
        travelFee: 1500
      });
      await runGlobal(page, 'toggleFee');
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'board 1 - default board',
    path: 'board/',
    selectors: boardSelectors,
    act: async page => {
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'board 2 - material price',
    path: 'board/',
    selectors: boardSelectors,
    act: async page => {
      await setFields(page, { boardW: 120, boardH: 60, qty: 1, fabricW: 145, matUnit: 850 });
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'board 3 - multiple boards',
    path: 'board/',
    selectors: boardSelectors,
    act: async page => {
      await setFields(page, { boardW: 95, boardH: 210, qty: 4, fabricW: 145, matUnit: 620 });
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'board 4 - sponge tier',
    path: 'board/',
    selectors: boardSelectors,
    act: async page => {
      await setFields(page, { boardW: 160, boardH: 80, qty: 2, fabricW: 280, matUnit: 980 });
      await setRadio(page, 't3');
      await runGlobal(page, 'onTierChange');
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'board 5 - pattern repeat',
    path: 'board/',
    selectors: boardSelectors,
    act: async page => {
      await setFields(page, {
        boardW: 130,
        boardH: 75,
        qty: 3,
        fabricW: 145,
        matUnit: 1100,
        patMatch: 'yes',
        repeat: 64
      });
      await runGlobal(page, 'onPatChange');
      await runGlobal(page, 'recalc');
    }
  },
  {
    name: 'board 6 - freight enabled',
    path: 'board/',
    selectors: boardSelectors,
    act: async page => {
      await setFields(page, { boardW: 180, boardH: 120, qty: 2, fabricW: 145, matUnit: 780, freightChk: true, freight: 1800 });
      await runGlobal(page, 'recalc');
    }
  }
];

test.describe('formula parity against source Vercel site', () => {
  for (const scenario of scenarios) {
    test(scenario.name, async ({ browser }) => {
      await parityCheck(browser, scenario);
    });
  }
});
