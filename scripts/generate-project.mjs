import fs from 'node:fs/promises';
import path from 'node:path';

const SEARCH_URLS = {
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  google: { name: 'Google', url: 'https://www.google.com/search?q=' },
  brave: { name: 'Brave Search', url: 'https://search.brave.com/search?q=' },
  startpage: { name: 'Startpage', url: 'https://www.startpage.com/do/search?q=' },
  kagi: { name: 'Kagi', url: 'https://kagi.com/search?q=' },
};

const MODULE_FLAGS = [
  ['ad-tracker-shield', 'MODULE_AD_SHIELD'],
  ['https-upgrade', 'MODULE_HTTPS_UPGRADE'],
  ['cookie-banner-zap', 'MODULE_COOKIE_ZAP'],
  ['script-lite', 'MODULE_SCRIPT_LITE'],
  ['image-lazy', 'MODULE_IMAGE_LAZY'],
  ['tab-freezer', 'MODULE_TAB_FREEZER'],
  ['bottom-omnibox', 'MODULE_BOTTOM_OMNIBOX'],
  ['multi-tab-strip', 'MODULE_MULTI_TAB_STRIP'],
  ['speed-dial', 'MODULE_SPEED_DIAL'],
  ['gesture-bar', 'MODULE_GESTURE_BAR'],
  ['floating-fab', 'MODULE_FLOATING_FAB'],
  ['qr-share', 'MODULE_QUICK_SHARE'],
  ['theme-engine', 'MODULE_THEME_ENGINE'],
  ['force-dark-web', 'MODULE_FORCE_DARK_WEB'],
  ['reader-mode', 'MODULE_READER_MODE'],
  ['custom-css-injector', 'MODULE_CUSTOM_CSS'],
  ['quick-find', 'MODULE_QUICK_FIND'],
  ['privacy-vault', 'MODULE_PRIVACY_VAULT'],
  ['desktop-ua', 'MODULE_DESKTOP_UA'],
  ['download-shelf', 'MODULE_DOWNLOAD_SHELF'],
  ['extension-engine', 'MODULE_EXTENSIONS'],
  ['page-translator', 'MODULE_TRANSLATOR'],
];

const BUILTIN_EXTENSIONS = [
  {
    id: 'ext-dark-boost',
    name: 'Dark Contrast Boost',
    description: 'Smooths harsh page contrast for comfortable night viewing.',
    version: '1.1.0',
    latestVersion: '1.2.0',
    installed: true,
    enabled: true,
    builtIn: true,
    script: "document.documentElement.style.filter='contrast(1.03)';",
  },
  {
    id: 'ext-clean-links',
    name: 'Tracking Param Stripper',
    description: 'Strips utm_*, fbclid, and gclid tracking parameters from links.',
    version: '1.0.0',
    latestVersion: '1.1.0',
    installed: true,
    enabled: true,
    builtIn: true,
    script: "document.querySelectorAll('a[href]').forEach(function(a){try{var u=new URL(a.href);['utm_source','utm_medium','utm_campaign','fbclid','gclid'].forEach(function(k){u.searchParams.delete(k);});a.href=u.toString();}catch(e){}});",
  },
  {
    id: 'ext-yt-clean',
    name: 'Clean Video & Social Mode',
    description: 'Hides Shorts shelves and noisy floating banners.',
    version: '1.2.0',
    latestVersion: '1.2.0',
    installed: false,
    enabled: false,
    builtIn: true,
    script: "var s=document.createElement('style');s.textContent='ytm-reel-shelf-renderer{display:none!important}';document.head.appendChild(s);",
  },
  {
    id: 'ext-paywall-clean',
    name: 'Overlay & Modal Cleaner',
    description: 'Removes sticky overlay locks and restores page scrolling.',
    version: '2.0.0',
    latestVersion: '2.1.0',
    installed: false,
    enabled: false,
    builtIn: true,
    script: "document.body.style.overflow='auto';document.documentElement.style.overflow='auto';",
  },
  {
    id: 'ext-bionic-read',
    name: 'Focus Reading Enhancer',
    description: 'Improves paragraph spacing and line width for long articles.',
    version: '1.0.0',
    latestVersion: '1.0.0',
    installed: false,
    enabled: false,
    builtIn: true,
    script: "var s=document.createElement('style');s.textContent='p{line-height:1.75!important;max-width:68ch!important}';document.head.appendChild(s);",
  },
];

const PACKAGE_ID_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const APP_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,31}$/;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

function escKotlin(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/\r?\n/g, '\\n');
}

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, "\\'");
}

const MODULA_ICON_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAAka0lEQVR42u2deXQVRfbHv29JAkTDIkkgBEQRQRAQERBUwHGBcRQ8DuDBhSwYtlEYFUQUIohx2BQFHBaRMDogAX/DcgBFBUZFRVAYSELCGkCUJXswkLyl7++PpDrvJW9L0p33krqfc+qgL93V1bV8697q6tsGAASGYaTE6O8CMAzjP1gAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYlgAGEZiWAAYRmJYABhGYsz+LkAgYDQaYTTqq4WKokBRFH/far2A26PuMAAgfxdCBgwGAwwGA3c6LxgMBgAAEXfLukBqC8BoNEJRFAwYcB969+6DoqIimM1mGACgvCMKKndI8f8Gp+MIZZpagaIoaNy4MfYf2I8fvv8BJpMJdrvd37cekIj26NatG/70pz+htLTUyRKoKgoEosptUIbBAKe/EQggwGq1omnTpti/fz++++479ZoyQ7Imo9FIAKhr166Un59HRESKopCWiPwKCwupe/duBIBMJpPf7z3QksFgIADUokULOnbsGBER2e12XdqioKCAunbt6tQHJE5+L0BAiMDAgQPJYrGQ1WpV/9UqlZaWEhFRWloaNW3a1KnDcypLQhQ3btxIREQlJSWatoFjO/z5kUecril58nsB/J7MZjMBoOef/xsREVmtVk1nHsc8P/vsM+58bup/6tSputf/7DdnO12Tk/8LEBBJDMgVK1bo3gnfeOMN7oSV6n3QoEFks9lIURTN3TBR7zt27CCAzX4WABfJYDCQwWCgoKAg+vbbb4mIyGazaS4CIs+RTz4pvQiIgdiqVSs6c+YMEWnv94v8srKyKLJVKxYAFgDvHbJt27Z0/vx5XTqkmN2uXLlCPXv2JEBed0DU97Zt25xmai3rWlEUslqtdN9990ld1ywAPibRQQYMGEClFosuJqkQlWPHjlHL8JZOg0GWJCyfmTNn6jL4HfN86aWXnK7JiQXAp845duxY3TvnF198QTCUCYAsTwaEyA4ePNhJEPWo3/Xr1ztdkxMLQLVEYOkHS3UXgQULFzhdsyEnYelER0fTb7/9posAiPyOHj1KzZrxY1cWgBoksShoNpvpm2++ISJ9FwXj4+OkEAEhAF988YUudSrctWvXrlHvPn0I4NmfBcCHTulqhnCcrc6dO6fLbCU6bElJCfXr169Bd1ghbnPefJOI9LWqxo0f71FQZVtzYQHwkAwGg9sOIQbjvffeS6WlpbouCmZlZVHr1q0bZAcVA3Ho0KG6CKnj4F+1apVHIZVpvYUFwIfBHxMTQ40bN/baeRN0XBQUpvCuXbvIZDKpLoi/60eLJMSsffv2dOnSJV0EQNTfgQMH1LZ0VX+iXnv37t3g3S0WAB875jfffkNz5sxxGuzuRGDx4sW6iYDIc+nSpR7LUp+SGHBGo5H27NnjNFi1Qlhk+fn5dNtttzm1rWMSFsGQIUNo2/btbo+TLPm9AH4XgO3btxMR0cMPP+x24Kkd2WSir7/+WpeO7CgC48aNaxAiIMq/YMEC3YRT3V05cqTH9gNAYWFhdOHCBdq1ezcLgOwCIGYEsRPtwoUL1LFjR7cdQ/zWunVr3bauijUGi8VCAwYMcCpnfUtiIA4fPlx3wZw/f75HwRR1uG7dWiIi2rZtGwsAC0BZp9ixY4faofbv3+/RhxTn3HPPPerrpXotCp4/f57atm1bLzuqKG/HjrdQbm6OLvUkBGXPnj3qwp6rNhOi8PLLL6vnfvHFF/WyXlkAdBSAkpISIiJKTk52+ru7DvXcc885dUQ9Ove3335LQUFB9WpRUJQ1ODiIvv9+ry51JETywoULdOONN7odzKIN77vvPjUuAAsAC4BT43/++edqJxUd5MUXX3Qa7O5E4P333ycifRcFV3640qMgBVqqi7oRAvCXR//itp2EYLZs2ZJOnjxJREQWi4WIiHbu3MkCwAJQdVeaoihkt9tJURSfFgVNJhPt2rVLPV8vEZj898keBSlQkijfqFGjdK8Tb09ujMYywfy///yfep4oDwsAC4BLC8Bxdrlw8QK1b9/ebUcRv0VFRem6U1CI0oMPPhjQIiDqo0uXLlRQUKCWX0tEG3kz4d1FGWIBYAHwKgCO//3DDz9QSEgIAZ4XBQcMGEAWnV8fvnTpEnXo0CEgO66om0aNGtGBAweq1KeW9fDrr79SVFSU23rwFGVIlOnLL78MyHpkAQgQAXCcNVau9OyDi9lm/PjxTudpiSjbTz/9RI0aNXIrSP5KJlNZHSxfvkyXOnB0zYQl5Ko9RJtGRkZS1pksJ+FwrEe2AFgAvAqAY0eeNGmS02B3JwJLlizRTQREnmv+tcajINV1EvceGxvrth61uvdXX33VYzuINt2yZYvLdmALgAWgWgLg6IM/4GHmcVwUrIudgq+88orHgVBXSdRFjx496I8//lDrTI979hZRWdTFjBkzXA5+xzZhC4AFwCcBIKowIX///XePz5wdg1xmZWU5nasVQoyIiB75i/tHYHWRhAsSGhpK//vfIY91WFPEvZ44cYJuuOEGp+u6EqIhQ4Z4rHd1EZEFgAVAFQAfglOIv+3du5eCg4PdbswRHbF///7qxiK9FgWzs7M9bl3WO4l7Xb16NRHp4/cTEZWWllK//u5jJVQnylCFAPBGIBYAHy0Agejgy5YtI8D7ekB8fLxP+dYEkefPP/9MoaGhBNTtoqC4xwkTJugy+B3znDhxosf6Fu345Zdfeq1vXx8jSpT8XoB6IwBlx5R1yrFjx/okAosWLdJ9gKxdt5aAulsUFNfp27evblaOuLdPPvnE472Jek5KSvKpnlkAWABqJQBqCK9SzyG8HN+DFzOTniLw2muveRQkrZKwMpo3b06ZmZlEpF9Qz7S0NAoLC3O6rqvBX50oQ+wCsADUSgAcO9rp06cpMjLSbUcSv0VERKh70fUIhSXyfOKJJ3QXASF2KSkpTgKkFUJgi4uL6c4773QrsKJub7zxRrp48SILAAtA3QmAY8ffuXOnOtN7WhTs26cPXb161amTaz1oCgsLqVs3/T5Brr5W+9JLugx+xzYY89xzbsWs4pGrkXbv3l2ttmMXgAVAEwFwHADe4vqL32NiYmp0nep07NTUVGrWrJk6ULSqKyEoAwcO0P0jnitWLPcoYqI+Fy5c6HRedeqJ9wGwAGgSo16cExsb65MILFioX2gskeeWLVs07dxGY5mQRERE0OnTp4lIv6Ce+/bt8/juRW2jDLEAsABUEYCaWgBEFeb31atXqXfv3m47VUXocYN6PT1FICkpyaMg1aSeNm/erEu5RR3m5eVRp86d3dah+K1Tp06Ul5fndK6v8EYgFoAqHaq2X6lx3K0WHh6uDnh312sZ3pKOHz/udK6WiPsYNWpUrUVAnPvqq68Skb5+/4gRI9yWV9RnSEgI7du3r8btxRYAC0CVAVkbC0AgIs14C+kt/NpevXrptnfe8RPkd9xxh9N1q5PEOQ888AAp5W/i6eX3z5s3z2O9ibb65z8/cDqvurAAsADoIgDi3E/+/W+vA0508qeeeqrW1/VWnvT09BotCqqv1baKpLNnzxKRfn7/rl27PAb1FHX59NNPa9ZO7AKUtzMYTSCi8n8VAIDBYHB7rM1mg9lsxrp16zBv3jyYTCbYbDZNyyPy7NKlC1Z99JHXMrlj1Yer0K5dO9hsNhiN2nUXRVFgMplw8eJFxMXFQVEUGAwGtR4dEeUeOHCgU10ztYcFQGN8HWR2ux1GoxGvvvoqtm/fDrPZrLkIiDz/+sQTmD17NhRF8WkQm81mKIqCxMREPProo6pg6cGYMWNw7tw5mEwmKIri8Vhvf68eLCIAC4D2+NivHGexmJgYHD9+XB14WmI2m2G325GYmIjhI4arM687hOUwZMgQVTS0HvzCmpg1axZ27NihltGXe9EKo4G7PsAC4FfEYMzNzcWoUaNQ/McfMBqNmpu4wiqZ+4+5aNy4Mex2u0tLxWg0wm63Izo6Gh+Vuw1aI6yJHTt2YPbs2TAajZpbPozvsABoTHUHr91uh9lsxsGDBxE3ZgwArU3dijItWrQI165dg8lkcllOIoLBYEBycjKioqJUN0UrhDVx5swZjBkTr+k9MjWDBUBjajJ3i1lx44YNmDNnjqaLgjabDSaTCZ988gk++OADGAwGl+a22WwGESEpKQkPPvigep5m9VIuLna7HbGxsbh48ZJPfj+jLywAGlP9dfYyhF+cmJiIzZs3a7IoKKyL1NRU/O1vf3N7nLjW0KFDMX36dF38fuF2vPLKK/jmm2989vsZfWEBCCCEWR4fH4+MjIxaDRIigslkwtWrVxETE4MrV664NP2FD37TTTfhww8/1OW+hIXz6aef4t1339XlsWe168evVw8cWAC0pqYmACoGbX5+PkaNGuV20PqCMK0nTZqEQ4cOuRQT8dzdZDIhOTkZERERuvn96enpGD9+vFPZ/ArvJQDAAgCgZhtk9EKY7YcPH0ZCQgKA6g8Y4b+v/HAlPvroI7czrhCXuXPnYuDAgbr4/UajESUlJYiNi0NRUVGNBU1rAqnN/QkLADTeWaZBVsJkTklJQVLSW9UymYWAHPj5Z0yeNBmAawERfv/IkSMwZcoU9TwtERbH3//+d/x84EBA+f2BIEKBAAtAgCIWBWfMmIktW3xbFHR0IUY/+yxKSkpc7isQfn+nTrdi+fIV6m9al99sNmP16tVYsWJFQPj9TrABAIAFAIDG5qCGWYmBGxfn26KgmOnHjRuHzMxMlzsLhd8fFBSE1auT0bx5c7cbg2qKsCYOHTqEF154walstapaTc12VgCABSCgqc6ioPDfFy1ahI0bN7q1GMT5CxcuRP/+/XXx+00mE4qKijB69GhcvXoVRpP2uxs1KKi/SxAQsABojcb9ymlRcKzrRUFxzN69ezFt2jSPm31sNhueffYZTJo0SRe/X5Rt4sSJSEtLK7NC7AGw6s+4hAUA2o5ZPVaX1UXB9Sl46y3nRUHxPkF2djZiYmNgtVpdvlYr/P6uXbti6dIP1N+0LqfJZMLixYuxdu1azd9wDDgrogHAAgBtvUG9uqhYFJw5cyY2bfpPlcGVkJCA06dOu/X7FUVBo0aNsGbNGoSFhenm93+39ztMmTLFrRVSG7QsL4tJGSwA0LYz6Lm0VLFTcAzS09NhNpthNBoxZ84cbNmyxe2MK2b69957D3fddZfmfr9CZVbI5cuXETPavRXCBB4sABqjZ5cXC2wFBQV48sknYbfbsW3bNiQmJrp9rVY8OYiNjcW4ceN08fvFTSeMTUBWVpYucQ20hjcClaFPmBeJ0btb2e12mEwmpKenY/Dgh3Hy5CkArq0YsVbQo0cPLFmyBIB+z/vnzp2LrVu26hLZiNEPFgCNqQuzV+zX3717DwC4NLeFD37dddfh448/xnXXXaeKh5blMJvN2L17N157/XVd/P7K98RoC7sAqJ8dyzG+nyvREX9bvHgxunfvrr3f7xDUMz4+HuQhqCcTuLAAoP6uCNvtdpdlF37/+AkTEBcXp3tQz7Nnz9YLv5+pCguAxvhbSoTf37dvX7y3aJH6m5aIR5KzZ89Wg3rWhd+vqVDXP6NPF1gAAGg5bP3Zr4QP3rx5c3z88b8QEhKixtvXCuH37/h8B2bNmlWnQT01ddX8rdQBAgsAANJy2PpxPUH4/cuXL8ett3bS7WMe586dw5j4MXV+f/XVVQtkWADQMKxB4fe//PLLGDlypOZ+vwjqqShKeVDPi3Ue1FPTnYB1VurAhgVAY/whJsLvHzBgAObNm6duGNISsXV4+vTp2LNnj5+Ce2gZuIUlAGAB0Jy6NlOF3x8eHo7k5GT1dV8tZ0thTWzatAnz58/3Y3CPhmCrBRYsAAA0nVnquI+Kgf7hhytx88036+L3m81mnDp1CmPHjlV/YxoGLAAAtA3jU3elFs/ep782HcOGPa6b32+1WhEbG4ucnBy/BvXkRUDtYQHQGKojBRBm+IMPPoikt5LKZ2p9/P4pU6Zg7969ARXUk9EGFoB6iPiIZ+vWrbF69WoHf197v//fa/+NxYsXB15QT0YTWAA0p+4WAZKTk9G2bVvNP+YhNvukpaVh4oSJAALD79dyYbMevv6hCywAGqN3vxJ+/+zZszF48GDdgnpevXoVo0ePrtXXiQKZBnY7NYYFoB4h9tw/+uijSExM1OUjnmKmf/75591+UsxfNDQRCgRYAOoJYs99+/btsWrVKl2uIayJ5cuXIzk5mYN7SAALQD1AvGdvNBqRnJyMyMhI3fz+AwcO4MUXX1R/CyTYAtAeFoB6QMVHPP+BQYMG6eb3FxYWIjY21u0nxfyNtouAvAoIsABoj8b9SpjhI0aMwNSpr+j6MY9x48fh6NGjARvcg8OCaw8LgNZo2K+E39+xY0csX75c/U1LhDXx3nvvIWV9Cvv9kiG1AIgZJRBnA/HqbXBwMNasWYMWLVro+jGPqVOn6h7Us7YEYjvVd6QWgEDuUGKgv/POO7p+xDMnJwdxsWVxAzmop3xILQCCQFsQEoE2YmJi8Pzzz+vi94uBnpCQgFOnTgWs368XLHRlsABoTG3FxNEMT0io+Bqwlh1WvDL89ttvY/Pmzez3SwwLAAJrNnAM5vHII49g69atCAoKgt1u12SGFtbEV199hddff71Og3rWFn4MqD1SC0CgdgIhAleuXMGwYcMwa9asMheglot0Iqjn77//jng/BPVkAg+pBSCQESJgNpsxe/ZsPPLII8jPy9Pktdz4+HicP/9rnQf1rC0GTaM3+/tuAgMWgABGURTVZP/888/Rq1cv7Nv3o+qzV8d1EX7/jBkzsHPnzoB6ycdXNA22Ejhen19hAUBgrQG4Kpt4BHj27Fncd98ALF68GGazGUTk0yAWwT22bNmCpKSkeuX3V64LRltYADRGr5Bg4uUfIsLkyZMxatQoXL161atLIF4ZzsrKUoN6MuCIIOWwAGiMpn5qJRRFUQf0+vXr0adPH6Smprp1CcQ6gt1uR3x8PC5fvlzv/P7K98NoCwsAAvdpgCuES2A2m5GRkYG+ffsiOXm1upHHcXCLrcOvTJuG//73v/XS73dE21ZiMQFYAADUz5lFLOpZLBbEx49BfHw8LBaLGjBUiERKSgrefeedhhHUkz8OqjksAPUYR5cgOTkZd999NzIyMmAymWA2m5F5LBPjJ4xXj2Uq4PFfBgtAPcfRJThy5Ah69+6NlJQUEBFGPzsaBfkFDTKoZ63h+gDAAqA5/upW4lFhcXExYmJi0L17dxw4cCDgX/H1Fzz8y2ABgMZ7zP14H2LRz2q1Ii0tLSDDetWGhtJOgYS275jWU4R/XJuZUuzYE3n58/t5IoBoQ/P7HduppmJgt9vr9aNQrWEBQEWYLZPJVOOgG2LAmzT+Pl9NaYgdXLRNbdpJoHV8hfqK1LUgBu2hQ4fQvHlzFBUVeY25R6Aqm32ICIqioGnTMKQeSfX3bTU4RDulpaVh3759KCws9CgAjq9UO54PlAnj9ddfj4MHD/r7tgICA3g9hGGkRWoLQKBVpF0RU68hmt+BgNFo1CRuIbeTQ12ALQCGkRZ+DMgwEsMCwDASwwLAMBLDAsAwEsMCwDASwwLAMBLDAsAwEsMCwDASwwLAMBLDAsAwEsMCwDASwwLAMBLDAsAwEsOvA8P5NdPqvCIqzlMUpUavqBqNRqdXkcX1a5qXp5c7Raiw6mIwGNTYgp7qxtfjanp8detCtGdN71sW+HVgB0QUGV86TG3eSxdhut11fPEFH607roii05CjBFduQy3iBzRkpLYAROe46aabEB4ejvz8fJw4ccKnThMcHIzOt3VGcFAwjh8/jsLCQq/niVlPDMCOHTuie/fuCAsLQ2lpKU5nncbh/x3GtWvXnKwLbwQFBeH222+vEghUDIbi4mKcP38excXFAKAGxfRWViJCVFQUoqOjYbPZkJGRgWvXrrk8rk2bNmjTpg2sVisyMjJQUlLiMd/o6GhERUV5Pb4m7dmuXTtERkbCbrfjxIkTuHLlSq3zbsiQrMlkMhEA2rhxIxERFRYWUufOnQkAGY1Gl+eYzWYCQAkJCSR4bOhjTvl5u97DDz9Me/fupdLSUnJEURQ6e/YszZw5kxo3buyxHI5/a9OmDRUXF6t5VMZqtdKvv/5KGzZsoP739PeprOI+33rrLTXfHj16VCmTOG7+/Pnl17J4rENx/DvvvkNERBaLhW677Tav9+prMhqNdPDgQfXeExMTna7LqVJ91Vo+GhBhYWGYM2cOANcx6A0GA2w2GyIiIjBr1qyKP/hgYYqZf8GCBdi5cyf69++P4OBgWK1W5ORko7i4GAaDAdHR0XjzzTfx3XffISoqCoqi+BCyjFx+GVj8ZjabER0djeHDh+P7vd9j/vz5ZZ8b9yG0tmOYc0/WiLiWohCIvFst4nitfHTh3jz22GPo2bMnrFYrACAhIQHNmjWDzWarVx+BrStYABywWCwYPnw4hg4dqsaPd0QMxBkzZiAqKgqlpaUAvH+wQpjcSUlJmDJlCgAgNzcX06ZNQ7du3dCpc2d07twZf/3rX/HLL78AAHr16oWtW7eiSZMmUBTF4zWIKvz6L7/6Cu1uvBHdu3dH165d0LVrVwwcMABJSW8hNzcXADB16lTMmz8PCpHX8Nq+Dk7H43w5w+Dm3Joi8pgwYQIAICcnB4WFhYiOjsbTTz+ttgNTFb+bIf5KlV0AYZKnpqWqJrjBYHAyT/v06UM2m5XsdjvZbDYiIho2bJhbs1r81r9/f9U8P336NN1yyy1O+Tpe59P1n6om7NtvJ7nNW5wTFRVFBQUFRES0YcOGKseL49q3b09HM46qeQ8cNMht3sJknj17luoCdOve3a0LMHfu3LI6tJTSrbfe6t0FeOed8uMtXt0ub0mcd/fdfdU2SUhIoLVr1xIR0aH/HaKgoCCnuuDELkAVFFJQUlKC27vejhdffBFAxawhZpi5c/8Bk8mMa9euVWvmGj9+vDqLjx07FidPnkRISAiAMgvCYDAgKCgIiqJg3NhxOHXqFAAgNi4OLVq08PlrOOIY8YhRpODgYJw5cwaxMbGqeTyxfLb0hOMt+mJBG2ColqmthVFeUa/jYDKZcPnyZXz88cdYt24dAOCOHndg2LBhar0wFXBtoGJwZ2ZkYvPmzQCAl19+GR06dIDNZkNQUBCICGPGxOP++/+EK1euYPmK5RXnu8lXfJizUaNGuOeeewAABw8exNdffw2j0YjS0lJ1NV5RFFitVgQFBaGoqAgpKSkAgNatWuPOO+8EULXzOg60yoNOfDpcURTY7XZYLBaYzWbs378fe/fuBQD06dsHTZo0qdWntmqK4+Vqc22xtnLrrbdi+PDhAIC169ahtLQUu3btwpEjRwAAEydOVOuFqYAFwIGgoCAkJibi0qVLaNGiBRITEwEAVqsVERERSEx8AwCwbt06/Oc/myo+L+XGEhAdOyIiAhEREQCAzMxMp79VRnTQtLQ09be2bdt6PKe6A+jYsWNl5QqPQGRkpM95GDT8pKaoMmH91BRxbsLYBFx//fUoLS1F8urVAICSkhJ8+mmZFXD//fdj0KBBIB/WPWSCBQAVFkCTJk1w4sQJJCUlAQCeffZZDBkyBADw5ptvol27dsjPz8eMGTOq9W05x07urbOrxxkdPm3l07Ka8714Qi17LQefq3L7co+Vy1nTJUBhYUVEROCpUU8BADZt2oTU1FT1HtesWYPL2ZcBVCwQ1viCDRCpNwJVxm63Izg4GEuWLMHIkSNx77334rXXpsNisSA+Pg4A8PY/3kZOTg6aNG6snudu0Infc3JykJuTg9DQUHTu3NnjOWLw9OjeQ/3tzJmzHs/xtUeL8zt37gQAyMvLQ3Z2tse8bTabWi5PM6dwT2qytbemEmQymWCz2fDMM88gKioKAHD8+HHcfffdCGvaFCBCUVER0tPTETEoAsOGDUO3bt2QmpraIL+eXFP8vhLpryRWv1NSUoiI6MSJE9SoUSMCQP369SObzUZWq5Xy8vKIiOinn36ikJAQAso286gbgR5zvxFI/PbZZ5+pxw8qX30PDg4mg8GgJrFCHhrahE6cOE5ERL/99hs1a9bM5Qq20VjxFKCwsPwpwMaNBICCgoLUfE0mEwUHB5evlN+trpRv3rzZ62r96NGj1XKPGDGiSrlFvps3byYiouzsbAoPD3e74i7yXbhwYdlGIKuVunTtqtaVY32I5KrtxO+NGzeizMxMIiKy2+3kDqvVSkRES5cuddtWMiZ2AeCwfxxUtkHGaMSPP/6I999/H2azGY3LZ/tp06apz/5dne+JlStXqv/9wQcfILJVJCwWS9l1yzfDiGf5CxYsxC23dARQtt5QUFCgvj/gSMX/UsV/qxtyFDVfRVFgsVjQJroNVq1apc7ky5Ytc1t+MTv+8ssvTptqgLI1EfEFXovFgm7dbsdDDz0EAMjIyEB2drZP26JFeclhs5Gr5AphcQwfPgKdOnWCzWbDmTNnkJaWhrS0NKSnpyMtPR3p5amgoAAA8NRTT6Ft27Z+WfgMVPyuQv5KYhbYsKHMAjh+/Lj6vBgANW/enE6ePElERMuWLVNnPwA0eHCFBeBpHwAcZtgVK1ao52RlZdHTzzxD4eHhZDabKTQ0lO666y7atGmTeszRo0fdzv6Ov7Vu3VrdB7Bl6xYKDgmmyMgIuuGGGygyMpJ69OhB06dPpwsXLqh5v//++25n/8rl3rp1i3pecnIyRUdHU1BQEIWEhFD//v0pPT1d/XtcXJzHuqhiAVgs1K9fPwoNDaWIiAhqGd6SwsPDqWXLsn+bNm3qsQ2///571XoLDQ1V68VgMBAcrKrHH39cLeMbb7zhVBbJk98L4HcBSElZT0REmZmZqgCIv/35z3+m1atXU6tWrZw6zcMPP+SzADia4mJzijBX8/Pz6ejRo3Tu3Dmy2+3qZqGMjAzq0KGDx0HquBGoqKiIiIhKSkooNzeX8vLyKDc3lwoLC9U8xb9Lys1gb5tixHVvuukmOn/+vHq/xcXFlJmZSVlZWWSz2dR7WZ+S4jVfUX8LFixQN18VFBSoZc7Ly6P8/HzKzskhq9Xq0k0R9fzQQxVt4G7PvyiLyWSiw4cPqxuxwsLCfKoDCZLfC+B3AdiwYYM6i4gZvrIPajAYnc5xXAN4/PHHPQqAyE904vj4eNXHF4jBmZubQ/Pnz1c7qBYvAxER5eTk0Pbt2+mBBx5Qy+pL53cUge3bt6u+tOO18vPzKTExkcxms9c8K1sAjvk5ItYpdu3aVaUexH9v376diMpe4mrfvr36t8prCOKaL7zwgpr/5MmTXQqGbEnqeADCT+3SpQvatGmDgoIC/PLLz1CUiioRO+nE+/ninObNm6PHHT1ggAFHjhxBbm5utV4HDgkJQc+ePXH77bejZcuWuHbtKk6eOoUff/gReXl5qo/ry0p1SEgI+vTpU75OoDg8Yy/7948/ipGVlYW8vDwAvr0O7IgI3EFE6NixI3r27Km+bnv27Fns27cPubm5Tsd5q/MOHTrg5g43w2qxOvyt4jhFKXten52djdTU1Cp1azab0a9fPwQHB5e32y9e7+P666/Hnb3uhNlkRk5ODg4fPix9vACpBcBfeBuA1R2gviJiDNQkIIg3QdKrzL7iy0CWfbC7ggUADiGkQFDsvj0bFrM5gBp1fHG+40q0WLGvSSf1vLuNyl/TrX1TaxXGrPK9uy25h30Fju9pVCcMWXXOaeiwADCMxPA+AIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRGBYAhpEYFgCGkRgWAIaRmP8HDInMDGV/MWwAAAAASUVORK5CYII=';

async function writeConfined(baseDir, relPath, content) {
  const root = path.resolve(baseDir);
  const target = path.resolve(root, relPath.replace(/^\/+/, ''));
  if (!target.startsWith(root + path.sep)) {
    throw new Error(`Refusing to write outside build dir: ${relPath}`);
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf8');
}

async function writeConfinedBinary(baseDir, relPath, buffer) {
  const root = path.resolve(baseDir);
  const target = path.resolve(root, relPath.replace(/^\/+/, ''));
  if (!target.startsWith(root + path.sep)) {
    throw new Error(`Refusing to write outside build dir: ${relPath}`);
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
}

async function main() {
  const b64 = process.env.CONFIG_B64 || '';
  if (!b64) throw new Error('CONFIG_B64 environment variable is required.');
  const raw = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));

  const appName = typeof raw.appName === 'string' && APP_NAME_RE.test(raw.appName.trim()) ? raw.appName.trim() : 'Modula';
  const pkg = typeof raw.packageId === 'string' && PACKAGE_ID_RE.test(raw.packageId.trim()) ? raw.packageId.trim() : 'com.modula.browser';
  const pkgPath = pkg.replace(/\./g, '/');
  const search = SEARCH_URLS[raw.searchEngine] || SEARCH_URLS.duckduckgo;
  const themeMode = ['light', 'graphite', 'amoled'].includes(raw.themeMode) ? raw.themeMode : 'graphite';
  const accentColor = typeof raw.accentColor === 'string' && HEX_RE.test(raw.accentColor) ? raw.accentColor : '#2563EB';
  const cornerRadius = ['sharp', 'balanced', 'pill'].includes(raw.cornerRadius) ? raw.cornerRadius : 'balanced';
  const density = ['compact', 'standard', 'comfortable'].includes(raw.density) ? raw.density : 'standard';
  const fontScale = Math.min(125, Math.max(85, Number(raw.fontScale) || 100));
  const customCss = typeof raw.customCss === 'string' ? raw.customCss.slice(0, 4096) : '';
  const mods = raw.enabledModules && typeof raw.enabledModules === 'object' ? raw.enabledModules : {};

  // Support both exact module IDs and any older alias keys from previous workers
  const resolveFlag = (id) => {
    if (mods[id] !== undefined) return Boolean(mods[id]);
    const aliases = {
      'multi-tab-strip': 'tab-strip',
      'gesture-bar': 'swipe-gestures',
      'theme-engine': 'amoled-theme-engine',
      'quick-find': 'find-in-page',
      'privacy-vault': 'session-burn',
      'download-shelf': 'download-queue',
      'image-lazy': 'image-lazy-defer',
    };
    const alt = aliases[id];
    return alt ? Boolean(mods[alt]) : false;
  };

  let activeCount = 0;
  const buildConfigFlags = MODULE_FLAGS.map(([id, flag]) => {
    const enabled = resolveFlag(id);
    if (enabled) activeCount += 1;
    return `        buildConfigField("boolean", "${flag}", "${enabled}")`;
  }).join('\n');

  const shortcuts = [];
  if (Array.isArray(raw.shortcuts)) {
    for (const sc of raw.shortcuts.slice(0, 12)) {
      if (!sc || typeof sc !== 'object') continue;
      const title = typeof sc.title === 'string' ? sc.title.trim().slice(0, 28) : '';
      const rawUrl = typeof sc.url === 'string' ? sc.url.trim().slice(0, 256) : '';
      if (!title || !rawUrl) continue;
      try {
        const u = new URL(rawUrl);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
        // Strip studio preview .demo bookmarks so real APKs only keep genuine user bookmarks
        if (u.hostname.toLowerCase().endsWith('.demo')) continue;
        shortcuts.push({
          title,
          url: u.toString(),
          accent: typeof sc.accent === 'string' && HEX_RE.test(sc.accent) ? sc.accent : accentColor,
          letter: title.charAt(0).toUpperCase(),
        });
      } catch {
        // skip invalid shortcut
      }
    }
  }
  const shortcutsB64 = Buffer.from(JSON.stringify(shortcuts), 'utf8').toString('base64');
  const extensionsB64 = Buffer.from(JSON.stringify(BUILTIN_EXTENSIONS), 'utf8').toString('base64');
  const customCssB64 = Buffer.from(customCss, 'utf8').toString('base64');

  const outDir = path.resolve('android-build');
  await fs.rm(outDir, { recursive: true, force: true });

  const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'modula';
  await writeConfined(outDir, '.apk-slug', slug);

  await writeConfined(outDir, 'settings.gradle.kts', `pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = "${escKotlin(appName)}"
include(":app")
`);

  await writeConfined(outDir, 'build.gradle.kts', `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`);

  await writeConfined(outDir, 'gradle.properties', `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
`);

  await writeConfined(outDir, 'app/build.gradle.kts', `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.2.0"

${buildConfigFlags}
        buildConfigField("int", "ACTIVE_MODULE_COUNT", "${activeCount}")
        buildConfigField("String", "APP_DISPLAY_NAME", "\\"${escKotlin(appName)}\\"")
        buildConfigField("String", "DEFAULT_SEARCH_ID", "\\"${SEARCH_URLS[raw.searchEngine] ? raw.searchEngine : 'duckduckgo'}\\"")
        buildConfigField("String", "DEFAULT_SEARCH_NAME", "\\"${escKotlin(search.name)}\\"")
        buildConfigField("String", "DEFAULT_SEARCH_URL", "\\"${search.url}\\"")
        buildConfigField("String", "THEME_MODE", "\\"${themeMode}\\"")
        buildConfigField("String", "ACCENT_HEX", "\\"${accentColor}\\"")
        buildConfigField("String", "CORNER_RADIUS", "\\"${cornerRadius}\\"")
        buildConfigField("String", "UI_DENSITY", "\\"${density}\\"")
        buildConfigField("int", "FONT_SCALE_PCT", "${fontScale}")
        buildConfigField("String", "SHORTCUTS_B64", "\\"${shortcutsB64}\\"")
        buildConfigField("String", "BUILTIN_EXTENSIONS_B64", "\\"${extensionsB64}\\"")
        buildConfigField("String", "CUSTOM_CSS_B64", "\\"${customCssB64}\\"")
    }

    signingConfigs {
        create("release") {
            val ksPath = System.getenv("MODULA_KEYSTORE_PATH")
            if (!ksPath.isNullOrBlank()) {
                storeFile = file(ksPath)
                storePassword = System.getenv("MODULA_KEYSTORE_PASSWORD") ?: "modula123"
                keyAlias = System.getenv("MODULA_KEY_ALIAS") ?: "modula"
                keyPassword = System.getenv("MODULA_KEY_PASSWORD") ?: "modula123"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (!System.getenv("MODULA_KEYSTORE_PATH").isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
}
`);

  await writeConfined(outDir, 'app/proguard-rules.pro', `-optimizationpasses 5
-assumenosideeffects class android.util.Log { public static *** d(...); public static *** v(...); }
`);

  await writeConfined(outDir, 'app/src/main/AndroidManifest.xml', `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Modula"
        android:hardwareAccelerated="true">
        <meta-data android:name="android.webkit.WebView.MetricsOptOut" android:value="true" />
        <meta-data android:name="android.webkit.WebView.EnableSafeBrowsing" android:value="true" />
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" />
                <data android:scheme="http" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`);

  // Custom Modula Launcher Icon (Adaptive Icon for Android 8+, legacy PNG fallback, & raw asset for Start Page/Settings)
  const iconPngBytes = Buffer.from(MODULA_ICON_PNG_B64, 'base64');
  await writeConfinedBinary(outDir, 'app/src/main/res/drawable-nodpi/ic_launcher_artwork.png', iconPngBytes);
  await writeConfinedBinary(outDir, 'app/src/main/res/raw/modula_logo.png', iconPngBytes);
  await writeConfinedBinary(outDir, 'app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', iconPngBytes);
  await writeConfinedBinary(outDir, 'app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', iconPngBytes);

  await writeConfined(outDir, 'app/src/main/res/values/colors.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#000000</color>
</resources>
`);

  await writeConfined(outDir, 'app/src/main/res/drawable/ic_launcher_foreground.xml', `<?xml version="1.0" encoding="utf-8"?>
<inset xmlns:android="http://schemas.android.com/apk/res/android"
    android:drawable="@drawable/ic_launcher_artwork"
    android:inset="16%" />
`);

  const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;
  await writeConfined(outDir, 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', adaptiveIconXml);
  await writeConfined(outDir, 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml', adaptiveIconXml);

  await writeConfined(outDir, 'app/src/main/res/values/strings.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escXml(appName)}</string>
</resources>
`);

  await writeConfined(outDir, 'app/src/main/res/values/themes.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.Modula" parent="Theme.Material3.DayNight.NoActionBar" />
</resources>
`);

  await writeConfined(outDir, `app/src/main/java/${pkgPath}/MainActivity.kt`, `package ${pkg}

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.text.Editable
import android.text.TextUtils
import android.text.TextWatcher
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.net.URLEncoder
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : AppCompatActivity() {

    private data class BrowserTab(
        val id: Long,
        val webView: WebView,
        var title: String = "New Tab",
        var url: String = START_URL,
        var frozen: Boolean = false,
        val blockedCount: AtomicInteger = AtomicInteger(0)
    )

    private data class DownloadEntry(
        val filename: String,
        val url: String
    )

    companion object {
        private const val START_URL = "modula://start"
        private const val PREFS_NAME = "modula_browser_prefs"
        private const val DESKTOP_UA =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    }

    private lateinit var prefs: SharedPreferences

    private val tabs = mutableListOf<BrowserTab>()
    private val downloads = mutableListOf<DownloadEntry>()
    private var activeTabIndex = 0
    private var nextTabId = 1L

    private var desktopModeActive = false
    private var readerModeActive = false
    private var findBarVisible = false
    private var tabTrayVisible = false
    private var downloadsVisible = false
    private var fabMenuVisible = false
    private var settingsVisible = false
    private var activeSettingsTab = "general"
    private var updateStatusMessage = "Tap Check for Updates to scan installed extensions and browser version."

    private lateinit var webContainer: FrameLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var urlInput: EditText
    private lateinit var shieldText: TextView
    private lateinit var backBtn: TextView
    private var forwardBtn: TextView? = null
    private lateinit var reloadBtn: TextView
    private var readerBtn: TextView? = null
    private var findBtn: TextView? = null
    private var tabCountBtn: TextView? = null
    private var settingsBtn: TextView? = null
    private var tabStripContainer: LinearLayout? = null
    private var findBarView: LinearLayout? = null
    private var findInput: EditText? = null
    private var findMatchLabel: TextView? = null
    private var burnBanner: TextView? = null
    private var tabTrayOverlay: LinearLayout? = null
    private var tabTrayList: LinearLayout? = null
    private var tabTrayHeader: TextView? = null
    private var downloadsOverlay: LinearLayout? = null
    private var downloadsList: LinearLayout? = null
    private var downloadsToggleLabel: TextView? = null
    private var desktopToggleLabel: TextView? = null
    private var fabMenuCard: LinearLayout? = null
    private var settingsOverlay: LinearLayout? = null
    private var settingsContent: LinearLayout? = null
    private var settingsTabsBar: LinearLayout? = null

    private val logoPngBase64: String by lazy {
        try {
            resources.openRawResource(R.raw.modula_logo).use { stream ->
                Base64.encodeToString(stream.readBytes(), Base64.NO_WRAP)
            }
        } catch (_: Exception) {
            ""
        }
    }

    private val effectiveTheme: String
        get() {
            val saved = if (::prefs.isInitialized) prefs.getString("theme_mode", null) else null
            if (!saved.isNullOrBlank()) return saved
            return if (BuildConfig.MODULE_THEME_ENGINE) BuildConfig.THEME_MODE else "light"
        }

    private val useBottomOmnibox: Boolean
        get() = if (::prefs.isInitialized) prefs.getBoolean("bottom_omnibox", BuildConfig.MODULE_BOTTOM_OMNIBOX) else BuildConfig.MODULE_BOTTOM_OMNIBOX

    private val adShieldEnabled: Boolean
        get() = if (::prefs.isInitialized) prefs.getBoolean("ad_shield", BuildConfig.MODULE_AD_SHIELD) else BuildConfig.MODULE_AD_SHIELD

    private val httpsUpgradeEnabled: Boolean
        get() = if (::prefs.isInitialized) prefs.getBoolean("https_upgrade", BuildConfig.MODULE_HTTPS_UPGRADE) else BuildConfig.MODULE_HTTPS_UPGRADE

    private val cookieZapEnabled: Boolean
        get() = if (::prefs.isInitialized) prefs.getBoolean("cookie_zap", BuildConfig.MODULE_COOKIE_ZAP) else BuildConfig.MODULE_COOKIE_ZAP

    private val forceDarkEnabled: Boolean
        get() = if (::prefs.isInitialized) prefs.getBoolean("force_dark", BuildConfig.MODULE_FORCE_DARK_WEB) else BuildConfig.MODULE_FORCE_DARK_WEB

    private val scriptLiteEnabled: Boolean
        get() = if (::prefs.isInitialized) prefs.getBoolean("script_lite", BuildConfig.MODULE_SCRIPT_LITE) else BuildConfig.MODULE_SCRIPT_LITE

    private val activeFontScale: Int
        get() = if (::prefs.isInitialized) prefs.getInt("font_scale", if (BuildConfig.MODULE_THEME_ENGINE) BuildConfig.FONT_SCALE_PCT else 100) else 100

    private val activeSearchId: String
        get() = (if (::prefs.isInitialized) prefs.getString("search_engine", null) else null) ?: BuildConfig.DEFAULT_SEARCH_ID

    private fun searchMeta(id: String): Pair<String, String> = when (id) {
        "google" -> Pair("Google", "https://www.google.com/search?q=")
        "brave" -> Pair("Brave Search", "https://search.brave.com/search?q=")
        "startpage" -> Pair("Startpage", "https://www.startpage.com/do/search?q=")
        "kagi" -> Pair("Kagi", "https://kagi.com/search?q=")
        else -> Pair("DuckDuckGo", "https://duckduckgo.com/?q=")
    }

    private val isDarkTheme: Boolean
        get() = effectiveTheme != "light"

    private val accentColor: Int by lazy {
        val hex = if (BuildConfig.MODULE_THEME_ENGINE) BuildConfig.ACCENT_HEX else "#2563EB"
        try { Color.parseColor(hex) } catch (_: Exception) { Color.parseColor("#2563EB") }
    }

    private val chromeBgColor: Int by lazy {
        when (effectiveTheme) {
            "amoled" -> Color.parseColor("#000000")
            "graphite" -> Color.parseColor("#0F172A")
            else -> Color.parseColor("#FFFFFF")
        }
    }

    private val chromeTextColor: Int by lazy {
        if (isDarkTheme) Color.parseColor("#F8FAFC") else Color.parseColor("#0F172A")
    }

    private val chromeMutedColor: Int by lazy {
        if (isDarkTheme) Color.parseColor("#94A3B8") else Color.parseColor("#64748B")
    }

    private val chromeBorderColor: Int by lazy {
        when (effectiveTheme) {
            "amoled" -> Color.parseColor("#1F2937")
            "graphite" -> Color.parseColor("#1E293B")
            else -> Color.parseColor("#E4E7EC")
        }
    }

    private val inputBgColor: Int by lazy {
        when (effectiveTheme) {
            "amoled" -> Color.parseColor("#111111")
            "graphite" -> Color.parseColor("#1E293B")
            else -> Color.parseColor("#F1F5F9")
        }
    }

    private val inputBorderColor: Int by lazy {
        when (effectiveTheme) {
            "amoled" -> Color.parseColor("#262626")
            "graphite" -> Color.parseColor("#334155")
            else -> Color.parseColor("#E2E8F0")
        }
    }

    private val pageBgHex: String
        get() {
            val pageDark = forceDarkEnabled || isDarkTheme
            return when {
                effectiveTheme == "amoled" && pageDark -> "#000000"
                pageDark -> "#0B1120"
                else -> "#FFFFFF"
            }
        }

    private val cardRadiusDp: Float by lazy {
        if (!BuildConfig.MODULE_THEME_ENGINE) 10f
        else when (BuildConfig.CORNER_RADIUS) {
            "sharp" -> 4f
            "pill" -> 22f
            else -> 12f
        }
    }

    private val omniboxRadiusDp: Float by lazy {
        if (!BuildConfig.MODULE_THEME_ENGINE) 10f
        else when (BuildConfig.CORNER_RADIUS) {
            "sharp" -> 4f
            "pill" -> 99f
            else -> 12f
        }
    }

    private val customCssText: String by lazy {
        try {
            String(Base64.decode(BuildConfig.CUSTOM_CSS_B64, Base64.DEFAULT), Charsets.UTF_8)
        } catch (_: Exception) {
            ""
        }
    }

    private val blockedHosts = setOf(
        "doubleclick.net", "googlesyndication.com", "google-analytics.com",
        "googletagmanager.com", "googleadservices.com", "adservice.google.com",
        "facebook.net", "connect.facebook.net", "adnxs.com", "taboola.com",
        "outbrain.com", "scorecardresearch.com", "hotjar.com", "mixpanel.com",
        "amazon-adsystem.com", "criteo.com", "pubmatic.com", "rubiconproject.com",
        "openx.net", "casalemedia.com", "adsrvr.org", "quantserve.com",
        "segment.io", "amplitude.com", "fullstory.com", "clarity.ms",
        "sentry.io", "newrelic.com", "tiktokw.us", "analytics.tiktok.com"
    )

    private val heavyWidgetHosts = setOf(
        "intercom.io", "widget.intercom.io", "drift.com", "js.driftt.com",
        "zendesk.com", "static.zdassets.com", "crisp.chat", "client.crisp.chat",
        "hubspot.com", "js.hs-scripts.com", "snap.licdn.com", "bat.bing.com",
        "platform.twitter.com", "connect.facebook.net"
    )

    private fun dp(v: Float): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()

    private fun dpF(v: Float): Float =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)

    private fun roundedBox(fill: Int, stroke: Int = Color.TRANSPARENT, radiusDp: Float = cardRadiusDp, strokeDp: Float = 1f): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(fill)
            cornerRadius = dpF(radiusDp)
            if (stroke != Color.TRANSPARENT) {
                setStroke(dp(strokeDp), stroke)
            }
        }
    }

    private fun hairline(): View = View(this).apply {
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1f))
        setBackgroundColor(chromeBorderColor)
    }

    private fun makeIconBtn(label: String, color: Int = chromeTextColor, sizeSp: Float = 16f, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            setTextColor(color)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp)
            gravity = Gravity.CENTER
            minWidth = dp(34f)
            minHeight = dp(36f)
            setPadding(dp(6f), dp(4f), dp(6f), dp(4f))
            background = roundedBox(Color.TRANSPARENT, Color.TRANSPARENT, 8f)
            setOnClickListener { onClick() }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

        // Match Android system bars to the chosen Modula theme
        window.statusBarColor = chromeBgColor
        window.navigationBarColor = chromeBgColor
        val insets = WindowCompat.getInsetsController(window, window.decorView)
        insets.isAppearanceLightStatusBars = !isDarkTheme
        insets.isAppearanceLightNavigationBars = !isDarkTheme

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(chromeBgColor)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        // Respect Android 15+ edge-to-edge status bar, camera cutout, nav bar, and IME keyboard
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        // Loading progress hairline
        progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(2.5f))
            max = 100
            progress = 0
            visibility = View.INVISIBLE
            progressDrawable.setTint(accentColor)
        }
        root.addView(progressBar)

        // Multi-Tab Strip (if enabled)
        if (BuildConfig.MODULE_MULTI_TAB_STRIP) {
            val stripScroll = HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                setBackgroundColor(chromeBgColor)
                setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
            }
            val strip = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            tabStripContainer = strip
            stripScroll.addView(strip)
            root.addView(stripScroll)
            root.addView(hairline())
        }

        val omnibox = buildOmniboxView()
        if (!useBottomOmnibox) {
            root.addView(omnibox)
            root.addView(hairline())
        }

        // Find in Page Bar (if enabled)
        if (BuildConfig.MODULE_QUICK_FIND) {
            val findBar = buildFindBarView().apply { visibility = View.GONE }
            findBarView = findBar
            root.addView(findBar)
        }

        // Session Burn status banner
        val banner = TextView(this).apply {
            visibility = View.GONE
            setBackgroundColor(Color.parseColor("#DC2626"))
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            gravity = Gravity.CENTER
            setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
            text = "Session cookies, cache, and tabs wiped."
        }
        burnBanner = banner
        root.addView(banner)

        // Main Viewport Container (WebViews + Floating FAB + Tab Tray + Downloads + Settings)
        val viewportStack = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            setBackgroundColor(Color.parseColor(pageBgHex))
        }

        webContainer = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        viewportStack.addView(webContainer)

        // Floating Quick Action FAB (if enabled)
        if (BuildConfig.MODULE_FLOATING_FAB) {
            viewportStack.addView(buildFloatingFabOverlay())
        }

        // Tab Tray Overlay (if enabled)
        if (BuildConfig.MODULE_MULTI_TAB_STRIP) {
            val tray = buildTabTrayOverlay().apply { visibility = View.GONE }
            tabTrayOverlay = tray
            viewportStack.addView(tray)
        }

        // Downloads Drawer Overlay (if enabled)
        if (BuildConfig.MODULE_DOWNLOAD_SHELF) {
            val dlOverlay = buildDownloadsOverlay().apply { visibility = View.GONE }
            downloadsOverlay = dlOverlay
            viewportStack.addView(dlOverlay)
        }

        // Built-in Browser Settings, Bookmarks & Extensions Overlay
        val settingsView = buildSettingsOverlay().apply { visibility = View.GONE }
        settingsOverlay = settingsView
        viewportStack.addView(settingsView)

        root.addView(viewportStack)

        // Bottom Omnibox (when enabled)
        if (useBottomOmnibox) {
            root.addView(hairline())
            root.addView(omnibox)
        }

        // Edge Swipe Gesture Bar (when enabled)
        if (BuildConfig.MODULE_GESTURE_BAR) {
            root.addView(hairline())
            root.addView(buildGestureBar())
        }

        setContentView(root)

        // Open initial tab (either incoming intent URL or Modula Start Page)
        val incomingUrl = intent?.dataString
        openNewTab(if (!incomingUrl.isNullOrBlank()) incomingUrl else START_URL)
    }

    private fun buildOmniboxView(): LinearLayout {
        val padV = when {
            !BuildConfig.MODULE_THEME_ENGINE -> dp(8f)
            BuildConfig.UI_DENSITY == "compact" -> dp(6f)
            BuildConfig.UI_DENSITY == "comfortable" -> dp(12f)
            else -> dp(8f)
        }
        val padH = when {
            !BuildConfig.MODULE_THEME_ENGINE -> dp(10f)
            BuildConfig.UI_DENSITY == "compact" -> dp(8f)
            BuildConfig.UI_DENSITY == "comfortable" -> dp(14f)
            else -> dp(10f)
        }

        val wrapper = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(chromeBgColor)
            setPadding(padH, padV, padH, padV)
        }

        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        backBtn = makeIconBtn("←", chromeTextColor, 17f) {
            currentTab()?.let { tab ->
                if (tab.webView.canGoBack()) {
                    tab.webView.goBack()
                } else if (tab.url != START_URL) {
                    loadStartPage(tab)
                }
            }
        }
        row.addView(backBtn)

        // Rounded Omnibox Capsule matching LiveBrowserPreview
        val capsule = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundedBox(inputBgColor, inputBorderColor, omniboxRadiusDp, 1f)
            setPadding(dp(10f), dp(2f), dp(8f), dp(2f))
            layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f).apply {
                marginStart = dp(4f)
                marginEnd = dp(4f)
            }
        }

        shieldText = TextView(this).apply {
            visibility = if (adShieldEnabled) View.VISIBLE else View.GONE
            text = "🛡"
            setTextColor(Color.parseColor("#16A34A"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.MONOSPACE
            setPadding(0, 0, dp(6f), 0)
            setOnClickListener {
                val count = currentTab()?.blockedCount?.get() ?: 0
                Toast.makeText(
                    this@MainActivity,
                    "Ad Shield active · " + count + " trackers blocked on this tab",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
        capsule.addView(shieldText)

        urlInput = EditText(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
            background = null
            setTextColor(chromeTextColor)
            setHintTextColor(chromeMutedColor)
            hint = "Search " + searchMeta(activeSearchId).first + " or URL"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.MONOSPACE
            setSingleLine(true)
            ellipsize = TextUtils.TruncateAt.END
            imeOptions = EditorInfo.IME_ACTION_GO
            setOnFocusChangeListener { _, hasFocus ->
                val tab = currentTab() ?: return@setOnFocusChangeListener
                if (hasFocus) {
                    setText(if (tab.url == START_URL) "" else tab.url)
                    setSelection(text.length)
                } else {
                    updateAddressDisplay(tab)
                }
            }
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE || actionId == EditorInfo.IME_ACTION_SEARCH) {
                    navigateCurrent(text.toString())
                    hideKeyboard()
                    clearFocus()
                    true
                } else false
            }
        }
        capsule.addView(urlInput)

        reloadBtn = TextView(this).apply {
            text = "↻"
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            gravity = Gravity.CENTER
            setPadding(dp(6f), dp(4f), dp(2f), dp(4f))
            setOnClickListener {
                currentTab()?.let { tab ->
                    if (tab.url == START_URL) loadStartPage(tab) else tab.webView.reload()
                }
            }
        }
        capsule.addView(reloadBtn)
        row.addView(capsule)

        // Reader Mode Button
        if (BuildConfig.MODULE_READER_MODE) {
            val btn = makeIconBtn("▤", chromeTextColor, 15f) { toggleReaderMode() }
            readerBtn = btn
            row.addView(btn)
        }

        // Quick Find Button
        if (BuildConfig.MODULE_QUICK_FIND) {
            val btn = makeIconBtn("⌕", chromeTextColor, 17f) { toggleFindBar() }
            findBtn = btn
            row.addView(btn)
        }

        // Multi-Tab Counter Box
        if (BuildConfig.MODULE_MULTI_TAB_STRIP) {
            val btn = TextView(this).apply {
                text = "1"
                setTextColor(chromeTextColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(dp(28f), dp(28f)).apply {
                    marginStart = dp(4f)
                    marginEnd = dp(2f)
                }
                background = roundedBox(Color.TRANSPARENT, chromeMutedColor, 6f, 1.5f)
                setOnClickListener { toggleTabTray() }
            }
            tabCountBtn = btn
            row.addView(btn)
        }

        // One-Tap Session Burn Button
        if (BuildConfig.MODULE_PRIVACY_VAULT) {
            val burnBtn = makeIconBtn("🔥", Color.parseColor("#DC2626"), 15f) { burnSession() }
            row.addView(burnBtn)
        }

        // Built-in Browser Settings & Extensions Button
        val gearBtn = makeIconBtn("⚙", chromeTextColor, 16f) { toggleSettings() }
        settingsBtn = gearBtn
        row.addView(gearBtn)

        wrapper.addView(row)

        // Secondary compact tool row when Desktop UA, Quick Share, Translator, or Download Shelf are enabled
        if (BuildConfig.MODULE_DESKTOP_UA || BuildConfig.MODULE_DOWNLOAD_SHELF || BuildConfig.MODULE_QUICK_SHARE || BuildConfig.MODULE_TRANSLATOR) {
            val sep = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1f)).apply {
                    topMargin = dp(8f)
                    bottomMargin = dp(6f)
                }
                setBackgroundColor(chromeBorderColor)
            }
            wrapper.addView(sep)

            val toolRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }

            val homeLink = TextView(this).apply {
                text = "⌂ Home"
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setPadding(dp(4f), dp(2f), dp(10f), dp(2f))
                setOnClickListener { currentTab()?.let { loadStartPage(it) } }
            }
            toolRow.addView(homeLink)

            if (BuildConfig.MODULE_DESKTOP_UA) {
                val uaLabel = TextView(this).apply {
                    text = "Mobile"
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setPadding(dp(4f), dp(2f), dp(10f), dp(2f))
                    setOnClickListener { toggleDesktopUa() }
                }
                desktopToggleLabel = uaLabel
                toolRow.addView(uaLabel)
            }

            if (BuildConfig.MODULE_QUICK_SHARE) {
                val shareLink = TextView(this).apply {
                    text = "↗ Share"
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setPadding(dp(4f), dp(2f), dp(10f), dp(2f))
                    setOnClickListener { shareCurrentPage() }
                }
                toolRow.addView(shareLink)
            }

            if (BuildConfig.MODULE_TRANSLATOR) {
                val translateLink = TextView(this).apply {
                    text = "A文 Translate"
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setPadding(dp(4f), dp(2f), dp(10f), dp(2f))
                    setOnClickListener { translateCurrentPage() }
                }
                toolRow.addView(translateLink)
            }

            val spacer = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
            }
            toolRow.addView(spacer)

            if (BuildConfig.MODULE_DOWNLOAD_SHELF) {
                val dlLabel = TextView(this).apply {
                    text = "↓ (0)"
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    typeface = Typeface.MONOSPACE
                    setPadding(dp(4f), dp(2f), dp(4f), dp(2f))
                    setOnClickListener { toggleDownloadsDrawer() }
                }
                downloadsToggleLabel = dlLabel
                toolRow.addView(dlLabel)
            }

            wrapper.addView(toolRow)
        }

        return wrapper
    }

    private fun buildFindBarView(): LinearLayout {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(chromeBgColor)
            setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
        }

        val input = EditText(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(34f), 1f)
            background = roundedBox(inputBgColor, inputBorderColor, 8f, 1f)
            setPadding(dp(10f), 0, dp(10f), 0)
            setTextColor(chromeTextColor)
            setHintTextColor(chromeMutedColor)
            hint = "Find in page..."
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setSingleLine(true)
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                    val q = s?.toString() ?: ""
                    currentTab()?.webView?.let { wv ->
                        if (q.isEmpty()) {
                            wv.clearMatches()
                            findMatchLabel?.text = "0 matches"
                        } else {
                            wv.findAllAsync(q)
                        }
                    }
                }
                override fun afterTextChanged(s: Editable?) {}
            })
        }
        findInput = input
        bar.addView(input)

        val matchLabel = TextView(this).apply {
            text = "0 matches"
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.MONOSPACE
            setPadding(dp(8f), 0, dp(6f), 0)
        }
        findMatchLabel = matchLabel
        bar.addView(matchLabel)

        bar.addView(makeIconBtn("↓", chromeTextColor, 14f) { currentTab()?.webView?.findNext(true) })
        bar.addView(makeIconBtn("✕", chromeMutedColor, 14f) { toggleFindBar(forceClose = true) })
        return bar
    }

    private fun buildGestureBar(): LinearLayout {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(chromeBgColor)
            setPadding(dp(16f), dp(6f), dp(16f), dp(8f))
        }

        val backLink = TextView(this).apply {
            text = "← Swipe Back"
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.MONOSPACE
            setOnClickListener {
                currentTab()?.let { if (it.webView.canGoBack()) it.webView.goBack() else loadStartPage(it) }
            }
        }
        bar.addView(backLink)

        val handleHolder = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(12f), 1f)
        }
        val handle = View(this).apply {
            layoutParams = FrameLayout.LayoutParams(dp(56f), dp(4f), Gravity.CENTER)
            background = roundedBox(chromeMutedColor, Color.TRANSPARENT, 99f)
            alpha = 0.45f
        }
        handleHolder.addView(handle)
        bar.addView(handleHolder)

        val fwd = TextView(this).apply {
            text = "Forward →"
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.MONOSPACE
            setOnClickListener {
                currentTab()?.let { if (it.webView.canGoForward()) it.webView.goForward() }
            }
        }
        forwardBtn = fwd
        bar.addView(fwd)
        return bar
    }

    private fun buildFloatingFabOverlay(): LinearLayout {
        val holder = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.END
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM or Gravity.END
            ).apply {
                marginEnd = dp(14f)
                bottomMargin = dp(14f)
            }
        }

        val menuCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            background = roundedBox(chromeBgColor, chromeBorderColor, 12f, 1f)
            elevation = dpF(6f)
            setPadding(dp(6f), dp(6f), dp(6f), dp(6f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(8f)
            }
        }
        fabMenuCard = menuCard

        fun addFabAction(label: String, action: () -> Unit) {
            val item = TextView(this).apply {
                text = label
                setTextColor(chromeTextColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setPadding(dp(12f), dp(8f), dp(16f), dp(8f))
                setOnClickListener {
                    fabMenuVisible = false
                    menuCard.visibility = View.GONE
                    action()
                }
            }
            menuCard.addView(item)
        }

        addFabAction("Reload Page") { currentTab()?.webView?.reload() }
        addFabAction("New Tab") { openNewTab(START_URL) }
        addFabAction("Home") { currentTab()?.let { loadStartPage(it) } }
        holder.addView(menuCard)

        val fabBtn = TextView(this).apply {
            text = "✦"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(dp(46f), dp(46f))
            background = roundedBox(accentColor, Color.TRANSPARENT, 99f)
            elevation = dpF(8f)
            setOnClickListener {
                fabMenuVisible = !fabMenuVisible
                menuCard.visibility = if (fabMenuVisible) View.VISIBLE else View.GONE
            }
        }
        holder.addView(fabBtn)
        return holder
    }

    private fun buildTabTrayOverlay(): LinearLayout {
        val overlay = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(chromeBgColor)
            setPadding(dp(16f), dp(14f), dp(16f), dp(14f))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            isClickable = true
        }

        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }

        val trayHeader = TextView(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            text = "Open Tabs (1)"
            setTextColor(chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
        }
        tabTrayHeader = trayHeader
        headerRow.addView(trayHeader)

        val newTabBtn = TextView(this).apply {
            text = "+ New Tab"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            background = roundedBox(accentColor, Color.TRANSPARENT, 8f)
            setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
            setOnClickListener {
                tabTrayVisible = false
                tabTrayOverlay?.visibility = View.GONE
                openNewTab(START_URL)
            }
        }
        headerRow.addView(newTabBtn)

        val closeTrayBtn = makeIconBtn("✕", chromeMutedColor, 16f) { toggleTabTray(forceClose = true) }
        headerRow.addView(closeTrayBtn)
        overlay.addView(headerRow)
        overlay.addView(hairline())

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val trayList = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(12f), 0, dp(12f))
        }
        tabTrayList = trayList
        scroll.addView(trayList)
        overlay.addView(scroll)
        return overlay
    }

    private fun buildDownloadsOverlay(): LinearLayout {
        val drawer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(chromeBgColor)
            setPadding(dp(16f), dp(12f), dp(16f), dp(14f))
            elevation = dpF(10f)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            )
            isClickable = true
        }

        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val title = TextView(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            text = "Download Queue"
            setTextColor(chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTypeface(null, Typeface.BOLD)
        }
        headerRow.addView(title)
        headerRow.addView(makeIconBtn("✕", chromeMutedColor, 14f) { toggleDownloadsDrawer(forceClose = true) })
        drawer.addView(headerRow)

        val dlList = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(6f), 0, 0)
        }
        downloadsList = dlList
        drawer.addView(dlList)
        return drawer
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createConfiguredWebView(tabProvider: () -> BrowserTab?): WebView {
        val webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor(pageBgHex))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.textZoom = activeFontScale
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.builtInZoomControls = true
            settings.displayZoomControls = false
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            if (desktopModeActive) {
                settings.userAgentString = DESKTOP_UA
            }
        }

        // Privacy-hardened cookie defaults: block 3rd-party tracking cookies
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, false)
        }

        if (forceDarkEnabled && WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(webView.settings, true)
        }

        webView.setFindListener { activeMatchOrdinal, numberOfMatches, _ ->
            runOnUiThread {
                val label = if (numberOfMatches == 0) {
                    "0 matches"
                } else {
                    (activeMatchOrdinal + 1).toString() + "/" + numberOfMatches.toString()
                }
                findMatchLabel?.text = label
            }
        }

        webView.setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
            try {
                val filename = URLUtil.guessFileName(url, contentDisposition, mimetype)
                val req = DownloadManager.Request(Uri.parse(url)).apply {
                    setMimeType(mimetype)
                    addRequestHeader("User-Agent", userAgent)
                    setTitle(filename)
                    setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename)
                }
                val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(req)
                downloads.add(0, DownloadEntry(filename, url))
                refreshDownloadsUi()
                Toast.makeText(this@MainActivity, "Downloading " + filename, Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                Toast.makeText(this@MainActivity, "Could not start download", Toast.LENGTH_SHORT).show()
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (tabProvider() == currentTab()) {
                    progressBar.progress = newProgress
                    progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.INVISIBLE
                }
            }

            override fun onReceivedTitle(view: WebView?, title: String?) {
                val tab = tabProvider() ?: return
                if (!title.isNullOrBlank() && tab.url != START_URL) {
                    tab.title = title
                    refreshTabUi()
                }
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val target = request?.url?.toString() ?: return false
                if (target.startsWith("modula://search?q=")) {
                    val q = Uri.parse(target).getQueryParameter("q") ?: ""
                    navigateCurrent(q)
                    return true
                }
                if (target == "modula://settings-bookmarks") {
                    activeSettingsTab = "bookmarks"
                    toggleSettings(forceOpen = true)
                    return true
                }
                if (target == START_URL) {
                    tabProvider()?.let { loadStartPage(it) }
                    return true
                }
                if (httpsUpgradeEnabled && target.startsWith("http://")) {
                    val upgraded = "https://" + target.substring(7)
                    view?.loadUrl(upgraded)
                    return true
                }
                return false
            }

            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                val host = request?.url?.host?.lowercase() ?: return null
                if (adShieldEnabled) {
                    if (blockedHosts.any { host == it || host.endsWith("." + it) }) {
                        tabProvider()?.let { tab ->
                            val count = tab.blockedCount.incrementAndGet()
                            if (tab == currentTab()) {
                                runOnUiThread { shieldText.text = "🛡 " + count }
                            }
                        }
                        return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                    }
                }
                if (scriptLiteEnabled) {
                    if (heavyWidgetHosts.any { host == it || host.endsWith("." + it) }) {
                        return WebResourceResponse("application/javascript", "utf-8", ByteArrayInputStream(ByteArray(0)))
                    }
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val tab = tabProvider() ?: return
                if (!url.isNullOrBlank() && !url.startsWith("about:blank") && !url.startsWith("data:")) {
                    tab.url = url
                    if (tab.title == "New Tab") {
                        tab.title = Uri.parse(url).host ?: url
                    }
                }
                if (tab == currentTab()) {
                    updateAddressDisplay(tab)
                    refreshTabUi()
                }
                if (tab.url != START_URL) {
                    if (BuildConfig.MODULE_IMAGE_LAZY) {
                        view?.evaluateJavascript(
                            "(function(){document.querySelectorAll('img:not([loading])').forEach(function(i){i.loading='lazy';});})();",
                            null
                        )
                    }
                    if (cookieZapEnabled) {
                        view?.evaluateJavascript(
                            "(function(){var s=document.createElement('style');s.textContent='[id*=cookie],[class*=cookie-banner],[class*=consent-banner],[id*=onetrust],.fc-consent-root,.qc-cmp2-container{display:none!important}html,body{overflow:auto!important}';document.head.appendChild(s);})();",
                            null
                        )
                    }
                    if (BuildConfig.MODULE_CUSTOM_CSS && customCssText.isNotBlank()) {
                        val jsCss = JSONObject.quote(customCssText)
                        view?.evaluateJavascript(
                            "(function(){var s=document.createElement('style');s.textContent=" + jsCss + ";document.head.appendChild(s);})();",
                            null
                        )
                    }
                    if (BuildConfig.MODULE_EXTENSIONS) {
                        runActiveExtensions(view)
                    }
                    if (readerModeActive && BuildConfig.MODULE_READER_MODE) {
                        applyReaderJs(view)
                    }
                }
            }
        }

        return webView
    }

    private fun loadSavedBookmarks(): JSONArray {
        val rawSaved = prefs.getString("bookmarks_json", null)
        if (rawSaved != null) {
            return try { JSONArray(rawSaved) } catch (_: Exception) { JSONArray() }
        }
        return try {
            val seed = String(Base64.decode(BuildConfig.SHORTCUTS_B64, Base64.DEFAULT), Charsets.UTF_8)
            JSONArray(seed)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun saveBookmarks(arr: JSONArray) {
        prefs.edit().putString("bookmarks_json", arr.toString()).apply()
        currentTab()?.let { if (it.url == START_URL) loadStartPage(it) }
    }

    private fun loadExtensions(): JSONArray {
        val rawSaved = prefs.getString("extensions_json", null)
        if (rawSaved != null) {
            return try { JSONArray(rawSaved) } catch (_: Exception) { JSONArray() }
        }
        return try {
            val seed = String(Base64.decode(BuildConfig.BUILTIN_EXTENSIONS_B64, Base64.DEFAULT), Charsets.UTF_8)
            JSONArray(seed)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun saveExtensions(arr: JSONArray) {
        prefs.edit().putString("extensions_json", arr.toString()).apply()
    }

    private fun runActiveExtensions(view: WebView?) {
        val list = loadExtensions()
        for (i in 0 until list.length()) {
            val obj = list.optJSONObject(i) ?: continue
            if (obj.optBoolean("installed", false) && obj.optBoolean("enabled", false)) {
                val script = obj.optString("script", "")
                if (script.isNotBlank()) {
                    val quoted = JSONObject.quote(script)
                    view?.evaluateJavascript("(function(){try{new Function(" + quoted + ")();}catch(e){}})();", null)
                }
            }
        }
    }

    private fun buildStartPageHtml(): String {
        val pageDark = forceDarkEnabled || isDarkTheme
        val bg = pageBgHex
        val fg = if (pageDark) "#F8FAFC" else "#0F172A"
        val muted = if (pageDark) "#94A3B8" else "#64748B"
        val cardBg = if (effectiveTheme == "amoled" && pageDark) "#0D0D0F" else if (pageDark) "#111827" else "#F8FAFC"
        val cardBorder = if (pageDark) "#1F2937" else "#E2E8F0"
        val rad = when {
            !BuildConfig.MODULE_THEME_ENGINE -> "10px"
            BuildConfig.CORNER_RADIUS == "sharp" -> "4px"
            BuildConfig.CORNER_RADIUS == "pill" -> "20px"
            else -> "12px"
        }
        val accentHex = if (BuildConfig.MODULE_THEME_ENGINE) BuildConfig.ACCENT_HEX else "#2563EB"
        val searchName = searchMeta(activeSearchId).first

        val shortcutsHtml = StringBuilder()
        if (BuildConfig.MODULE_SPEED_DIAL) {
            val arr = loadSavedBookmarks()
            shortcutsHtml.append("<div class='section-row'><span class='section-label'>Bookmarks</span><a class='add-link' href='modula://settings-bookmarks'>+ Manage</a></div>")
            if (arr.length() > 0) {
                shortcutsHtml.append("<div class='grid'>")
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val title = TextUtils.htmlEncode(obj.optString("title", "Site"))
                    val url = obj.optString("url", "")
                    if (url.isBlank()) continue
                    val host = TextUtils.htmlEncode(url.replace("https://", "").replace("http://", ""))
                    val badge = TextUtils.htmlEncode(obj.optString("letter", title.take(1).uppercase()))
                    val col = obj.optString("accent", accentHex)
                    shortcutsHtml.append(
                        "<a class='card' href='" + TextUtils.htmlEncode(url) + "'>" +
                            "<div class='badge' style='background:" + TextUtils.htmlEncode(col) + "'>" + badge + "</div>" +
                            "<div class='card-title'>" + title + "</div>" +
                            "<div class='card-url'>" + host + "</div>" +
                        "</a>"
                    )
                }
                shortcutsHtml.append("</div>")
            } else {
                shortcutsHtml.append(
                    "<a class='empty-box' href='modula://settings-bookmarks'>" +
                        "<div class='bare-title'>No bookmarks yet</div>" +
                        "<p class='bare-desc'>Tap here or open Settings → Bookmarks to add your favorite sites.</p>" +
                    "</a>"
                )
            }
        } else {
            shortcutsHtml.append(
                "<div class='bare-box'>" +
                    "<div class='bare-title'>Bare-Metal Launch Active</div>" +
                    "<p class='bare-desc'>Speed Dial module is disabled for fastest startup and minimal RAM. Enter any search or URL above.</p>" +
                "</div>"
            )
        }

        val logoImgHtml = if (logoPngBase64.isNotEmpty()) {
            "<img class='brand-logo' src='data:image/png;base64," + logoPngBase64 + "' alt='Logo'/>"
        } else ""

        return "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'/>" +
            "<style>" +
            "*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}" +
            "body{margin:0;padding:22px 20px 80px;background:" + bg + ";color:" + fg + ";font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;}" +
            ".brand-row{display:flex;align-items:center;gap:14px;margin:8px 0 22px;}" +
            ".brand-logo{width:52px;height:52px;border-radius:14px;border:1px solid " + cardBorder + ";flex-shrink:0;}" +
            "h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-0.02em;}" +
            ".sub{margin:3px 0 0;font-size:12px;color:" + muted + ";font-family:ui-monospace,monospace;}" +
            ".search-form{display:flex;align-items:center;gap:10px;padding:12px 14px;background:" + cardBg + ";border:1px solid " + cardBorder + ";border-radius:" + rad + ";margin-bottom:24px;}" +
            ".search-form input{flex:1;border:0;outline:0;background:transparent;color:" + fg + ";font-size:14px;}" +
            ".search-form button{border:0;background:" + accentHex + ";color:#fff;font-weight:600;font-size:12px;padding:7px 14px;border-radius:8px;}" +
            ".section-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;}" +
            ".section-label{font-size:12px;font-weight:600;color:" + muted + ";}" +
            ".add-link{font-size:12px;font-weight:600;color:" + accentHex + ";text-decoration:none;}" +
            ".grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}" +
            ".card{display:block;text-decoration:none;color:inherit;padding:14px;background:" + cardBg + ";border:1px solid " + cardBorder + ";border-radius:" + rad + ";}" +
            ".badge{width:30px;height:30px;border-radius:8px;color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;margin-bottom:10px;}" +
            ".card-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
            ".card-url{font-size:11px;color:" + muted + ";font-family:ui-monospace,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;}" +
            ".bare-box,.empty-box{display:block;text-decoration:none;color:inherit;padding:16px;border:1px dashed " + cardBorder + ";border-radius:" + rad + ";}" +
            ".bare-title{font-size:13px;font-weight:600;margin-bottom:4px;}" +
            ".bare-desc{margin:0;font-size:12px;color:" + muted + ";line-height:1.5;}" +
            "</style></head><body>" +
            "<div class='brand-row'>" + logoImgHtml +
            "<div><h1>" + TextUtils.htmlEncode(BuildConfig.APP_DISPLAY_NAME) + "</h1>" +
            "<p class='sub'>" + BuildConfig.ACTIVE_MODULE_COUNT + " active modules · v" + BuildConfig.VERSION_NAME + "</p></div></div>" +
            "<form class='search-form' action='modula://search' method='GET'>" +
            "<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='" + muted + "' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><circle cx='11' cy='11' r='8'/><path d='m21 21-4.3-4.3'/></svg>" +
            "<input name='q' type='text' placeholder='Search " + TextUtils.htmlEncode(searchName) + "...' autocomplete='off'/>" +
            "<button type='submit'>Go</button></form>" +
            shortcutsHtml.toString() +
            "</body></html>"
    }

    private fun loadStartPage(tab: BrowserTab) {
        tab.url = START_URL
        tab.title = "New Tab"
        tab.blockedCount.set(0)
        tab.webView.loadDataWithBaseURL("https://modula.local/", buildStartPageHtml(), "text/html", "UTF-8", null)
        if (tab == currentTab()) {
            updateAddressDisplay(tab)
            refreshTabUi()
        }
    }

    private fun openNewTab(initialUrl: String) {
        if (!BuildConfig.MODULE_MULTI_TAB_STRIP && tabs.isNotEmpty()) {
            val existing = tabs[0]
            if (initialUrl == START_URL) loadStartPage(existing) else navigateTab(existing, initialUrl)
            return
        }
        lateinit var tab: BrowserTab
        val wv = createConfiguredWebView { tab }
        tab = BrowserTab(id = nextTabId++, webView = wv)
        tabs.add(tab)
        webContainer.addView(wv)
        switchToTab(tabs.size - 1)
        if (initialUrl == START_URL) {
            loadStartPage(tab)
        } else {
            navigateTab(tab, initialUrl)
        }
    }

    private fun switchToTab(index: Int) {
        if (index !in tabs.indices) return
        activeTabIndex = index
        tabs.forEachIndexed { idx, tab ->
            if (idx == activeTabIndex) {
                tab.webView.visibility = View.VISIBLE
                if (tab.frozen) {
                    tab.webView.onResume()
                    tab.frozen = false
                }
            } else {
                tab.webView.visibility = View.GONE
                if (BuildConfig.MODULE_TAB_FREEZER && !tab.frozen) {
                    tab.webView.onPause()
                    tab.frozen = true
                }
            }
        }
        currentTab()?.let { updateAddressDisplay(it) }
        refreshTabUi()
    }

    private fun closeTab(index: Int) {
        if (index !in tabs.indices) return
        if (tabs.size == 1) {
            loadStartPage(tabs[0])
            return
        }
        val removed = tabs.removeAt(index)
        webContainer.removeView(removed.webView)
        removed.webView.destroy()
        val nextIdx = if (activeTabIndex >= tabs.size) tabs.size - 1 else activeTabIndex
        switchToTab(nextIdx)
    }

    private fun currentTab(): BrowserTab? = tabs.getOrNull(activeTabIndex)

    private fun navigateCurrent(raw: String) {
        val tab = currentTab() ?: return
        navigateTab(tab, raw)
    }

    private fun navigateTab(tab: BrowserTab, raw: String) {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() || trimmed == START_URL) {
            loadStartPage(tab)
            return
        }
        val rawTarget = when {
            trimmed.startsWith("https://") || trimmed.startsWith("http://") -> trimmed
            trimmed.contains(".") && !trimmed.contains(" ") -> "https://" + trimmed
            else -> searchMeta(activeSearchId).second + URLEncoder.encode(trimmed, "UTF-8")
        }
        val target = if (httpsUpgradeEnabled && rawTarget.startsWith("http://")) {
            "https://" + rawTarget.substring(7)
        } else {
            rawTarget
        }
        tab.url = target
        tab.blockedCount.set(0)
        tab.webView.loadUrl(target)
        updateAddressDisplay(tab)
    }

    private fun updateAddressDisplay(tab: BrowserTab) {
        if (!urlInput.hasFocus()) {
            val shown = if (tab.url == START_URL) "" else tab.url.replace("https://", "").replace("http://", "")
            urlInput.setText(shown)
        }
        val blocked = tab.blockedCount.get()
        shieldText.text = if (blocked > 0) "🛡 " + blocked else "🛡"
        backBtn.alpha = if (tab.webView.canGoBack() || tab.url != START_URL) 1f else 0.35f
    }

    private fun refreshTabUi() {
        tabCountBtn?.text = tabs.size.toString()
        tabTrayHeader?.text = "Open Tabs (" + tabs.size + ")"

        tabStripContainer?.let { strip ->
            strip.removeAllViews()
            tabs.forEachIndexed { idx, tab ->
                val isCurrent = idx == activeTabIndex
                val chip = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    background = roundedBox(
                        if (isCurrent) inputBgColor else Color.TRANSPARENT,
                        if (isCurrent) inputBorderColor else Color.TRANSPARENT,
                        8f,
                        1f
                    )
                    setPadding(dp(10f), dp(4f), dp(6f), dp(4f))
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    ).apply { marginEnd = dp(4f) }
                }
                val titleView = TextView(this).apply {
                    text = tab.title
                    setTextColor(if (isCurrent) chromeTextColor else chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    if (isCurrent) setTypeface(null, Typeface.BOLD)
                    maxWidth = dp(125f)
                    setSingleLine(true)
                    ellipsize = TextUtils.TruncateAt.END
                    setOnClickListener { switchToTab(idx) }
                }
                val closeView = TextView(this).apply {
                    text = " ✕"
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setPadding(dp(4f), 0, dp(2f), 0)
                    setOnClickListener { closeTab(idx) }
                }
                chip.addView(titleView)
                chip.addView(closeView)
                strip.addView(chip)
            }
            val addBtn = makeIconBtn("+", chromeTextColor, 16f) { openNewTab(START_URL) }
            strip.addView(addBtn)
        }

        if (tabTrayVisible) {
            refreshTabTrayList()
        }
    }

    private fun refreshTabTrayList() {
        val list = tabTrayList ?: return
        list.removeAllViews()
        tabs.forEachIndexed { idx, tab ->
            val isCurrent = idx == activeTabIndex
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = roundedBox(
                    if (isCurrent) inputBgColor else Color.TRANSPARENT,
                    if (isCurrent) accentColor else chromeBorderColor,
                    10f,
                    1f
                )
                setPadding(dp(12f), dp(10f), dp(8f), dp(10f))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dp(8f) }
            }
            val textCol = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener {
                    switchToTab(idx)
                    toggleTabTray(forceClose = true)
                }
            }
            textCol.addView(TextView(this).apply {
                text = tab.title
                setTextColor(chromeTextColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTypeface(null, Typeface.BOLD)
                setSingleLine(true)
                ellipsize = TextUtils.TruncateAt.END
            })
            textCol.addView(TextView(this).apply {
                text = tab.url + if (tab.frozen) " · Frozen (RAM reclaimed)" else ""
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                typeface = Typeface.MONOSPACE
                setSingleLine(true)
                ellipsize = TextUtils.TruncateAt.END
            })
            card.addView(textCol)
            card.addView(makeIconBtn("✕", chromeMutedColor, 14f) { closeTab(idx) })
            list.addView(card)
        }
    }

    private fun refreshDownloadsUi() {
        downloadsToggleLabel?.text = "↓ (" + downloads.size + ")"
        val list = downloadsList ?: return
        list.removeAllViews()
        if (downloads.isEmpty()) {
            list.addView(TextView(this).apply {
                text = "No downloads yet. Tap any downloadable file on the web to save it here."
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setPadding(0, dp(6f), 0, dp(6f))
            })
        } else {
            downloads.take(8).forEach { dl ->
                val item = TextView(this).apply {
                    text = "✓ " + dl.filename
                    setTextColor(chromeTextColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    typeface = Typeface.MONOSPACE
                    setPadding(0, dp(4f), 0, dp(4f))
                }
                list.addView(item)
            }
        }
    }

    private fun toggleReaderMode() {
        readerModeActive = !readerModeActive
        readerBtn?.background = roundedBox(
            if (readerModeActive) accentColor else Color.TRANSPARENT,
            Color.TRANSPARENT,
            8f
        )
        readerBtn?.setTextColor(if (readerModeActive) Color.WHITE else chromeTextColor)
        val tab = currentTab() ?: return
        if (tab.url == START_URL) return
        if (readerModeActive) {
            applyReaderJs(tab.webView)
        } else {
            tab.webView.reload()
        }
    }

    private fun applyReaderJs(view: WebView?) {
        val bg = if (isDarkTheme) "#0B1120" else "#FFFFFF"
        val fg = if (isDarkTheme) "#E2E8F0" else "#0F172A"
        view?.evaluateJavascript(
            "(function(){var a=document.querySelector('article,main')||document.body;var d=document.createElement('div');d.style.cssText='max-width:660px;margin:0 auto;padding:24px 18px;font:17px/1.75 Georgia,serif;background:" + bg + ";color:" + fg + "';d.innerHTML=a.innerHTML;document.body.innerHTML='';document.body.appendChild(d);document.body.style.background='" + bg + "';})();",
            null
        )
    }

    private fun toggleFindBar(forceClose: Boolean = false) {
        findBarVisible = if (forceClose) false else !findBarVisible
        findBarView?.visibility = if (findBarVisible) View.VISIBLE else View.GONE
        findBtn?.background = roundedBox(
            if (findBarVisible) accentColor else Color.TRANSPARENT,
            Color.TRANSPARENT,
            8f
        )
        findBtn?.setTextColor(if (findBarVisible) Color.WHITE else chromeTextColor)
        if (!findBarVisible) {
            findInput?.setText("")
            currentTab()?.webView?.clearMatches()
            hideKeyboard()
        } else {
            findInput?.requestFocus()
        }
    }

    private fun toggleTabTray(forceClose: Boolean = false) {
        tabTrayVisible = if (forceClose) false else !tabTrayVisible
        tabTrayOverlay?.visibility = if (tabTrayVisible) View.VISIBLE else View.GONE
        if (tabTrayVisible) refreshTabTrayList()
    }

    private fun toggleDownloadsDrawer(forceClose: Boolean = false) {
        downloadsVisible = if (forceClose) false else !downloadsVisible
        downloadsOverlay?.visibility = if (downloadsVisible) View.VISIBLE else View.GONE
        if (downloadsVisible) refreshDownloadsUi()
    }

    private fun buildSettingsOverlay(): LinearLayout {
        val overlay = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(chromeBgColor)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            isClickable = true
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16f), dp(12f), dp(12f), dp(10f))
        }
        val logoView = ImageView(this).apply {
            setImageResource(R.drawable.ic_launcher_artwork)
            layoutParams = LinearLayout.LayoutParams(dp(26f), dp(26f)).apply { marginEnd = dp(10f) }
            scaleType = ImageView.ScaleType.CENTER_CROP
        }
        header.addView(logoView)
        val headerTitle = TextView(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            text = BuildConfig.APP_DISPLAY_NAME + " Settings"
            setTextColor(chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTypeface(null, Typeface.BOLD)
        }
        header.addView(headerTitle)
        header.addView(makeIconBtn("✕", chromeMutedColor, 16f) { toggleSettings(forceClose = true) })
        overlay.addView(header)

        val tabsBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(12f), dp(2f), dp(12f), dp(8f))
        }
        settingsTabsBar = tabsBar
        overlay.addView(tabsBar)
        overlay.addView(hairline())

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(14f), dp(16f), dp(28f))
        }
        settingsContent = content
        scroll.addView(content)
        overlay.addView(scroll)
        return overlay
    }

    private fun toggleSettings(forceClose: Boolean = false, forceOpen: Boolean = false) {
        settingsVisible = when {
            forceClose -> false
            forceOpen -> true
            else -> !settingsVisible
        }
        settingsOverlay?.visibility = if (settingsVisible) View.VISIBLE else View.GONE
        settingsBtn?.background = roundedBox(
            if (settingsVisible) accentColor else Color.TRANSPARENT,
            Color.TRANSPARENT,
            8f
        )
        settingsBtn?.setTextColor(if (settingsVisible) Color.WHITE else chromeTextColor)
        if (settingsVisible) {
            renderSettingsUi()
        } else {
            hideKeyboard()
        }
    }

    private fun makeSmallButton(label: String, filled: Boolean, color: Int = accentColor, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            setTextColor(if (filled) Color.WHITE else chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            background = roundedBox(
                if (filled) color else inputBgColor,
                if (filled) color else inputBorderColor,
                8f,
                1f
            )
            setPadding(dp(12f), dp(7f), dp(12f), dp(7f))
            setOnClickListener { onClick() }
        }
    }

    private fun addSectionHeading(parent: LinearLayout, title: String) {
        parent.addView(TextView(this).apply {
            text = title
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            setPadding(0, dp(10f), 0, dp(6f))
        })
    }

    private fun addToggleRow(parent: LinearLayout, title: String, subtitle: String, checked: Boolean, onToggle: (Boolean) -> Unit) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundedBox(inputBgColor, inputBorderColor, 10f, 1f)
            setPadding(dp(12f), dp(10f), dp(10f), dp(10f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        col.addView(TextView(this).apply {
            text = title
            setTextColor(chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTypeface(null, Typeface.BOLD)
        })
        col.addView(TextView(this).apply {
            text = subtitle
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        })
        row.addView(col)
        val toggleBtn = makeSmallButton(if (checked) "ON" else "OFF", checked) {
            onToggle(!checked)
        }
        row.addView(toggleBtn)
        parent.addView(row)
    }

    private fun renderSettingsUi() {
        val tabsBar = settingsTabsBar ?: return
        val content = settingsContent ?: return
        tabsBar.removeAllViews()
        content.removeAllViews()

        val tabSpecs = listOf(
            Pair("general", "General"),
            Pair("bookmarks", "Bookmarks"),
            Pair("extensions", "Extensions"),
            Pair("updates", "Updates")
        )
        tabSpecs.forEach { (id, label) ->
            val selected = activeSettingsTab == id
            val chip = TextView(this).apply {
                text = label
                setTextColor(if (selected) Color.WHITE else chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTypeface(null, Typeface.BOLD)
                background = roundedBox(
                    if (selected) accentColor else Color.TRANSPARENT,
                    if (selected) accentColor else chromeBorderColor,
                    8f,
                    1f
                )
                setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(6f)
                }
                setOnClickListener {
                    activeSettingsTab = id
                    renderSettingsUi()
                }
            }
            tabsBar.addView(chip)
        }

        when (activeSettingsTab) {
            "general" -> renderGeneralSettings(content)
            "bookmarks" -> renderBookmarksSettings(content)
            "extensions" -> renderExtensionsSettings(content)
            else -> renderUpdatesSettings(content)
        }
    }

    private fun renderGeneralSettings(content: LinearLayout) {
        addSectionHeading(content, "Theme Mode")
        val themeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        listOf(Pair("amoled", "AMOLED"), Pair("graphite", "Graphite"), Pair("light", "Light")).forEach { (id, label) ->
            val btn = makeSmallButton(label, effectiveTheme == id) {
                prefs.edit().putString("theme_mode", id).apply()
                recreate()
            }
            btn.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
            themeRow.addView(btn)
        }
        content.addView(themeRow)

        addSectionHeading(content, "Address Bar Position")
        val barRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        val bottomBtn = makeSmallButton("Bottom Bar", useBottomOmnibox) {
            prefs.edit().putBoolean("bottom_omnibox", true).apply()
            recreate()
        }
        bottomBtn.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
        val topBtn = makeSmallButton("Top Bar", !useBottomOmnibox) {
            prefs.edit().putBoolean("bottom_omnibox", false).apply()
            recreate()
        }
        topBtn.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        barRow.addView(bottomBtn)
        barRow.addView(topBtn)
        content.addView(barRow)

        addSectionHeading(content, "Default Search Engine")
        val searchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        listOf(Pair("duckduckgo", "DDG"), Pair("google", "Google"), Pair("brave", "Brave"), Pair("startpage", "Start"), Pair("kagi", "Kagi")).forEach { (id, label) ->
            val btn = makeSmallButton(label, activeSearchId == id) {
                prefs.edit().putString("search_engine", id).apply()
                urlInput.hint = "Search " + searchMeta(id).first + " or URL"
                currentTab()?.let { if (it.url == START_URL) loadStartPage(it) }
                renderSettingsUi()
            }
            btn.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(4f) }
            searchRow.addView(btn)
        }
        content.addView(searchRow)

        addSectionHeading(content, "Page Text Zoom (" + activeFontScale + "%)")
        val zoomRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        listOf(85, 100, 115, 125).forEach { pct ->
            val btn = makeSmallButton(pct.toString() + "%", activeFontScale == pct) {
                prefs.edit().putInt("font_scale", pct).apply()
                tabs.forEach { it.webView.settings.textZoom = pct }
                renderSettingsUi()
            }
            btn.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
            zoomRow.addView(btn)
        }
        content.addView(zoomRow)

        addSectionHeading(content, "Privacy & Protection")
        addToggleRow(content, "Ad & Tracker Shield", "Block ad networks & tracking scripts", adShieldEnabled) { next ->
            prefs.edit().putBoolean("ad_shield", next).apply()
            shieldText.visibility = if (next) View.VISIBLE else View.GONE
            renderSettingsUi()
        }
        addToggleRow(content, "HTTPS-Only Guard", "Automatically upgrade http:// to https://", httpsUpgradeEnabled) { next ->
            prefs.edit().putBoolean("https_upgrade", next).apply()
            renderSettingsUi()
        }
        addToggleRow(content, "Cookie Banner Zapper", "Auto-hide GDPR cookie walls & scroll locks", cookieZapEnabled) { next ->
            prefs.edit().putBoolean("cookie_zap", next).apply()
            renderSettingsUi()
        }
        addToggleRow(content, "Force Dark Web Pages", "Darken bright websites automatically", forceDarkEnabled) { next ->
            prefs.edit().putBoolean("force_dark", next).apply()
            tabs.forEach { tab ->
                if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                    WebSettingsCompat.setAlgorithmicDarkeningAllowed(tab.webView.settings, next)
                }
            }
            currentTab()?.let { if (it.url == START_URL) loadStartPage(it) else it.webView.reload() }
            renderSettingsUi()
        }
        addToggleRow(content, "JavaScript Diet Mode", "Block heavy third-party chat & widget scripts", scriptLiteEnabled) { next ->
            prefs.edit().putBoolean("script_lite", next).apply()
            renderSettingsUi()
        }
    }

    private fun renderBookmarksSettings(content: LinearLayout) {
        val current = currentTab()
        if (current != null && current.url != START_URL) {
            val addCurrentBtn = makeSmallButton("+ Bookmark Current Page", true) {
                val arr = loadSavedBookmarks()
                val title = if (current.title.isNotBlank() && current.title != "New Tab") current.title else (Uri.parse(current.url).host ?: "Site")
                val obj = JSONObject()
                obj.put("title", title.take(28))
                obj.put("url", current.url)
                obj.put("accent", BuildConfig.ACCENT_HEX)
                obj.put("letter", title.take(1).uppercase())
                arr.put(obj)
                saveBookmarks(arr)
                Toast.makeText(this, "Bookmarked " + title, Toast.LENGTH_SHORT).show()
                renderSettingsUi()
            }
            addCurrentBtn.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
            content.addView(addCurrentBtn)
        }

        addSectionHeading(content, "Add New Bookmark")
        val titleInput = EditText(this).apply {
            hint = "Bookmark title (e.g. Wikipedia)"
            background = roundedBox(inputBgColor, inputBorderColor, 8f, 1f)
            setTextColor(chromeTextColor)
            setHintTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            setSingleLine(true)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(6f)
            }
        }
        val linkInput = EditText(this).apply {
            hint = "https://example.com"
            background = roundedBox(inputBgColor, inputBorderColor, 8f, 1f)
            setTextColor(chromeTextColor)
            setHintTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            setSingleLine(true)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        content.addView(titleInput)
        content.addView(linkInput)
        val saveBmBtn = makeSmallButton("+ Save Bookmark", true) {
            val t = titleInput.text.toString().trim()
            val rawU = linkInput.text.toString().trim()
            if (t.isEmpty() || rawU.isEmpty()) {
                Toast.makeText(this, "Enter both a title and URL", Toast.LENGTH_SHORT).show()
                return@makeSmallButton
            }
            val normalized = if (rawU.startsWith("http://") || rawU.startsWith("https://")) rawU else "https://" + rawU
            val arr = loadSavedBookmarks()
            val obj = JSONObject()
            obj.put("title", t.take(28))
            obj.put("url", normalized)
            obj.put("accent", BuildConfig.ACCENT_HEX)
            obj.put("letter", t.take(1).uppercase())
            arr.put(obj)
            saveBookmarks(arr)
            renderSettingsUi()
        }
        saveBmBtn.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            bottomMargin = dp(12f)
        }
        content.addView(saveBmBtn)

        val arr = loadSavedBookmarks()
        addSectionHeading(content, "Saved Bookmarks (" + arr.length() + ")")
        if (arr.length() == 0) {
            content.addView(TextView(this).apply {
                text = "No bookmarks saved yet."
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            })
        } else {
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    background = roundedBox(inputBgColor, inputBorderColor, 10f, 1f)
                    setPadding(dp(12f), dp(8f), dp(6f), dp(8f))
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(6f)
                    }
                }
                val col = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
                col.addView(TextView(this).apply {
                    text = obj.optString("title", "Site")
                    setTextColor(chromeTextColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTypeface(null, Typeface.BOLD)
                })
                col.addView(TextView(this).apply {
                    text = obj.optString("url", "")
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    typeface = Typeface.MONOSPACE
                    setSingleLine(true)
                    ellipsize = TextUtils.TruncateAt.END
                })
                row.addView(col)
                row.addView(makeIconBtn("✕", Color.parseColor("#DC2626"), 14f) {
                    val next = JSONArray()
                    for (j in 0 until arr.length()) {
                        if (j != i) next.put(arr.get(j))
                    }
                    saveBookmarks(next)
                    renderSettingsUi()
                })
                content.addView(row)
            }
        }
    }

    private fun renderExtensionsSettings(content: LinearLayout) {
        if (!BuildConfig.MODULE_EXTENSIONS) {
            content.addView(TextView(this).apply {
                text = "Extension & Userscript Engine was disabled during APK compilation. Enable it in Modula Studio to install and manage extensions."
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            })
            return
        }

        val list = loadExtensions()
        addSectionHeading(content, "Installed Extensions")
        var installedCount = 0
        for (i in 0 until list.length()) {
            val obj = list.optJSONObject(i) ?: continue
            if (!obj.optBoolean("installed", false)) continue
            installedCount += 1
            val name = obj.optString("name", "Extension")
            val ver = obj.optString("version", "1.0.0")
            val latest = obj.optString("latestVersion", ver)
            val enabled = obj.optBoolean("enabled", true)
            val builtIn = obj.optBoolean("builtIn", false)
            val hasUpdate = ver != latest

            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = roundedBox(inputBgColor, inputBorderColor, 10f, 1f)
                setPadding(dp(12f), dp(10f), dp(10f), dp(10f))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(8f)
                }
            }
            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val infoCol = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            infoCol.addView(TextView(this).apply {
                text = name
                setTextColor(chromeTextColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTypeface(null, Typeface.BOLD)
            })
            infoCol.addView(TextView(this).apply {
                text = "v" + ver + (if (hasUpdate) " → v" + latest + " available" else " · up to date")
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                typeface = Typeface.MONOSPACE
            })
            topRow.addView(infoCol)

            val toggleBtn = makeSmallButton(if (enabled) "ON" else "OFF", enabled) {
                obj.put("enabled", !enabled)
                saveExtensions(list)
                renderSettingsUi()
            }
            topRow.addView(toggleBtn)

            topRow.addView(makeIconBtn("✕", Color.parseColor("#DC2626"), 14f) {
                if (builtIn) {
                    obj.put("installed", false)
                    obj.put("enabled", false)
                    saveExtensions(list)
                } else {
                    val next = JSONArray()
                    for (j in 0 until list.length()) {
                        if (j != i) next.put(list.get(j))
                    }
                    saveExtensions(next)
                }
                Toast.makeText(this, "Removed " + name, Toast.LENGTH_SHORT).show()
                renderSettingsUi()
            })
            card.addView(topRow)

            if (hasUpdate) {
                val updBtn = makeSmallButton("Update to v" + latest, true) {
                    obj.put("version", latest)
                    saveExtensions(list)
                    Toast.makeText(this, "Updated " + name + " to v" + latest, Toast.LENGTH_SHORT).show()
                    renderSettingsUi()
                }
                updBtn.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(8f)
                }
                card.addView(updBtn)
            }
            content.addView(card)
        }
        if (installedCount == 0) {
            content.addView(TextView(this).apply {
                text = "No extensions installed yet."
                setTextColor(chromeMutedColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            })
        }

        // Catalog of available extensions to install
        var hasAvailable = false
        for (i in 0 until list.length()) {
            val o = list.optJSONObject(i) ?: continue
            if (!o.optBoolean("installed", false)) hasAvailable = true
        }
        if (hasAvailable) {
            addSectionHeading(content, "Install New Extensions")
            for (i in 0 until list.length()) {
                val obj = list.optJSONObject(i) ?: continue
                if (obj.optBoolean("installed", false)) continue
                val name = obj.optString("name", "Extension")
                val desc = obj.optString("description", "")
                val latest = obj.optString("latestVersion", "1.0.0")
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    background = roundedBox(inputBgColor, inputBorderColor, 10f, 1f)
                    setPadding(dp(12f), dp(10f), dp(10f), dp(10f))
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(8f)
                    }
                }
                val col = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
                }
                col.addView(TextView(this).apply {
                    text = name + " (v" + latest + ")"
                    setTextColor(chromeTextColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTypeface(null, Typeface.BOLD)
                })
                col.addView(TextView(this).apply {
                    text = desc
                    setTextColor(chromeMutedColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                })
                row.addView(col)
                row.addView(makeSmallButton("Install", true) {
                    obj.put("installed", true)
                    obj.put("enabled", true)
                    obj.put("version", latest)
                    saveExtensions(list)
                    Toast.makeText(this, "Installed " + name, Toast.LENGTH_SHORT).show()
                    renderSettingsUi()
                })
                content.addView(row)
            }
        }

        // Custom Extension Installer
        addSectionHeading(content, "Install Custom JS Extension")
        val nameInput = EditText(this).apply {
            hint = "Extension name (e.g. Auto Dark CSS)"
            background = roundedBox(inputBgColor, inputBorderColor, 8f, 1f)
            setTextColor(chromeTextColor)
            setHintTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            setSingleLine(true)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(6f)
            }
        }
        val codeInput = EditText(this).apply {
            hint = "JavaScript code to run on pages..."
            background = roundedBox(inputBgColor, inputBorderColor, 8f, 1f)
            setTextColor(chromeTextColor)
            setHintTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.MONOSPACE
            minLines = 3
            gravity = Gravity.TOP or Gravity.START
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        content.addView(nameInput)
        content.addView(codeInput)
        val installCustomBtn = makeSmallButton("+ Install Custom Extension", true) {
            val n = nameInput.text.toString().trim()
            val c = codeInput.text.toString().trim()
            if (n.isEmpty() || c.isEmpty()) {
                Toast.makeText(this, "Enter an extension name and JavaScript snippet", Toast.LENGTH_SHORT).show()
                return@makeSmallButton
            }
            val next = loadExtensions()
            val obj = JSONObject()
            obj.put("id", "custom-" + System.currentTimeMillis())
            obj.put("name", n.take(36))
            obj.put("description", "Custom user extension")
            obj.put("version", "1.0.0")
            obj.put("latestVersion", "1.0.0")
            obj.put("installed", true)
            obj.put("enabled", true)
            obj.put("builtIn", false)
            obj.put("script", c.take(4096))
            next.put(obj)
            saveExtensions(next)
            Toast.makeText(this, "Installed " + n, Toast.LENGTH_SHORT).show()
            renderSettingsUi()
        }
        installCustomBtn.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        content.addView(installCustomBtn)
    }

    private fun renderUpdatesSettings(content: LinearLayout) {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedBox(inputBgColor, inputBorderColor, 10f, 1f)
            setPadding(dp(14f), dp(12f), dp(14f), dp(12f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        card.addView(TextView(this).apply {
            text = BuildConfig.APP_DISPLAY_NAME + " v" + BuildConfig.VERSION_NAME
            setTextColor(chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(null, Typeface.BOLD)
        })
        card.addView(TextView(this).apply {
            text = "Package: " + BuildConfig.APPLICATION_ID + " · " + BuildConfig.ACTIVE_MODULE_COUNT + " modules"
            setTextColor(chromeMutedColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.MONOSPACE
            setPadding(0, dp(2f), 0, dp(6f))
        })
        card.addView(TextView(this).apply {
            text = updateStatusMessage
            setTextColor(chromeTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        })
        content.addView(card)

        val checkBtn = makeSmallButton("↻ Check for Updates", false) {
            val list = loadExtensions()
            var pending = 0
            for (i in 0 until list.length()) {
                val o = list.optJSONObject(i) ?: continue
                if (o.optBoolean("installed", false) && o.optString("version") != o.optString("latestVersion")) {
                    pending += 1
                }
            }
            updateStatusMessage = if (pending > 0) {
                pending.toString() + " extension update(s) available! Tap Update All Extensions below."
            } else {
                "Browser v" + BuildConfig.VERSION_NAME + " and all installed extensions are up to date."
            }
            renderSettingsUi()
        }
        checkBtn.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            bottomMargin = dp(8f)
        }
        content.addView(checkBtn)

        val list = loadExtensions()
        var hasPending = false
        for (i in 0 until list.length()) {
            val o = list.optJSONObject(i) ?: continue
            if (o.optBoolean("installed", false) && o.optString("version") != o.optString("latestVersion")) {
                hasPending = true
            }
        }
        if (hasPending) {
            val updateAllBtn = makeSmallButton("Update All Extensions", true) {
                var updated = 0
                for (i in 0 until list.length()) {
                    val o = list.optJSONObject(i) ?: continue
                    if (o.optBoolean("installed", false) && o.optString("version") != o.optString("latestVersion")) {
                        o.put("version", o.optString("latestVersion"))
                        updated += 1
                    }
                }
                saveExtensions(list)
                updateStatusMessage = "Updated " + updated + " extension(s) to latest versions."
                Toast.makeText(this, "All extensions updated", Toast.LENGTH_SHORT).show()
                renderSettingsUi()
            }
            updateAllBtn.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            content.addView(updateAllBtn)
        }
    }

    private fun shareCurrentPage() {
        val tab = currentTab() ?: return
        val shareText = if (tab.url == START_URL) BuildConfig.APP_DISPLAY_NAME else tab.url
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, tab.title)
            putExtra(Intent.EXTRA_TEXT, shareText)
        }
        startActivity(Intent.createChooser(intent, "Share via"))
    }

    private fun translateCurrentPage() {
        val tab = currentTab() ?: return
        if (tab.url == START_URL) {
            Toast.makeText(this, "Open a webpage first to translate it", Toast.LENGTH_SHORT).show()
            return
        }
        val translatedUrl = "https://translate.google.com/translate?sl=auto&tl=en&u=" + URLEncoder.encode(tab.url, "UTF-8")
        navigateTab(tab, translatedUrl)
    }

    private fun toggleDesktopUa() {
        desktopModeActive = !desktopModeActive
        desktopToggleLabel?.text = if (desktopModeActive) "Desktop" else "Mobile"
        desktopToggleLabel?.setTextColor(if (desktopModeActive) accentColor else chromeMutedColor)
        tabs.forEach { tab ->
            tab.webView.settings.userAgentString = if (desktopModeActive) DESKTOP_UA else null
        }
        currentTab()?.let { if (it.url != START_URL) it.webView.reload() }
    }

    private fun burnSession() {
        CookieManager.getInstance().removeAllCookies(null)
        CookieManager.getInstance().flush()
        WebStorage.getInstance().deleteAllData()
        tabs.forEach {
            it.webView.clearHistory()
            it.webView.clearCache(true)
            webContainer.removeView(it.webView)
            it.webView.destroy()
        }
        tabs.clear()
        downloads.clear()
        refreshDownloadsUi()
        readerModeActive = false
        toggleFindBar(forceClose = true)
        toggleTabTray(forceClose = true)
        toggleDownloadsDrawer(forceClose = true)
        toggleSettings(forceClose = true)
        openNewTab(START_URL)

        burnBanner?.visibility = View.VISIBLE
        burnBanner?.postDelayed({ burnBanner?.visibility = View.GONE }, 2400)
    }

    private fun hideKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(window.decorView.windowToken, 0)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        when {
            settingsVisible -> toggleSettings(forceClose = true)
            tabTrayVisible -> toggleTabTray(forceClose = true)
            downloadsVisible -> toggleDownloadsDrawer(forceClose = true)
            findBarVisible -> toggleFindBar(forceClose = true)
            currentTab()?.webView?.canGoBack() == true -> currentTab()?.webView?.goBack()
            currentTab()?.url != START_URL -> currentTab()?.let { loadStartPage(it) }
            else -> super.onBackPressed()
        }
    }
}
`);

  console.log(`Generated full modular Android project for ${appName} (${pkg}) -> android-build`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
