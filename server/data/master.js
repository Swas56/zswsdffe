import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV, parseNumber } from './csv.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '../../data');
const MAIN_CSV = path.join(DATA_DIR, 'nse_equity_master.csv');
const SME_CSV = path.join(DATA_DIR, 'nse_sme_master.csv');

export const NSE_URLS = {
  main: 'https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv',
  sme: 'https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv',
};

// Explicit sector overrides for well-known NSE names (name-based classifier handles the rest)
const SECTOR_OVERRIDES = {
  RELIANCE: 'Oil & Gas', ONGC: 'Oil & Gas', OIL: 'Oil & Gas', BPCL: 'Oil & Gas', IOCL: 'Oil & Gas', HPCL: 'Oil & Gas', GAIL: 'Oil & Gas', PETRONET: 'Oil & Gas',
  HDFCBANK: 'Banking', ICICIBANK: 'Banking', SBIN: 'Banking', AXISBANK: 'Banking', KOTAKBANK: 'Banking', PNB: 'Banking', BANKBARODA: 'Banking', INDUSINDBK: 'Banking', FEDERALBNK: 'Banking', IDFCFIRSTB: 'Banking', BANDHANBNK: 'Banking', CANBK: 'Banking', UNIONBANK: 'Banking', RBLBANK: 'Banking', SouthBANK: 'Banking',
  BAJFINANCE: 'NBFC & Finance', BAJAJFINSV: 'NBFC & Finance', HDFCLIFE: 'Insurance', SBILIFE: 'Insurance', ICICIPRULI: 'Insurance', LICHOUSING: 'NBFC & Finance', SHRIRAMFIN: 'NBFC & Finance', CHOLAFIN: 'NBFC & Finance', MUTHOOTFIN: 'NBFC & Finance', PFC: 'NBFC & Finance', REC: 'NBFC & Finance', IRFC: 'NBFC & Finance', ABCAPITAL: 'NBFC & Finance', PAYTM: 'Fintech', ZOMATO: 'Consumer Tech', POLICYBZR: 'Fintech',
  TCS: 'IT Services', INFY: 'IT Services', WIPRO: 'IT Services', HCLTECH: 'IT Services', TECHM: 'IT Services', LTIM: 'IT Services', PERSISTENT: 'IT Services', COFORGE: 'IT Services', MPHASIS: 'IT Services', LTTS: 'IT Services', TATAELXSI: 'IT Services', ZENSARTECH: 'IT Services',
  SUNPHARMA: 'Pharma & Healthcare', CIPLA: 'Pharma & Healthcare', DRREDDY: 'Pharma & Healthcare', DIVISLAB: 'Pharma & Healthcare', HINDALCO: 'Metals & Mining', APOLLOHOSP: 'Hospitals', FORTIS: 'Hospitals', MAXHEALTH: 'Hospitals', LUPIN: 'Pharma & Healthcare', AUROPHARMA: 'Pharma & Healthcare', BIOCON: 'Pharma & Healthcare', TORNTPHARM: 'Pharma & Healthcare', ZYDUSLIFE: 'Pharma & Healthcare', GLENMARK: 'Pharma & Healthcare',
  TATAMOTORS: 'Automobile', MARUTI: 'Automobile', 'M&M': 'Automobile', HYUNDAI: 'Automobile', 'BAJAJ-AUTO': 'Automobile', EICHERMOT: 'Automobile', HEROMOTOCO: 'Automobile', TVSMOTOR: 'Automobile', ASHOKLEY: 'Automobile', BHARATFORG: 'Auto Ancillary', BOSCHLTD: 'Auto Ancillary', SAMVARDHANA: 'Auto Ancillary',
  ITC: 'FMCG', HINDUNILVR: 'FMCG', NESTLEIND: 'FMCG', BRITANNIA: 'FMCG', DABUR: 'FMCG', GODREJCP: 'FMCG', MARICO: 'FMCG', COLPAL: 'FMCG', TATACONSUM: 'FMCG', VBL: 'FMCG', EMALTD: 'FMCG',
  LT: 'Capital Goods & Infra', BEML: 'Capital Goods & Infra', BEL: 'Defence & Aerospace', HAL: 'Defence & Aerospace', BDL: 'Defence & Aerospace', MAZDOCK: 'Defence & Aerospace', SIEMENS: 'Capital Goods & Infra', ABB: 'Capital Goods & Infra', HONEYWELL: 'Capital Goods & Infra', CUMMINSIND: 'Capital Goods & Infra', TITAGARH: 'Capital Goods & Infra', IRCON: 'Capital Goods & Infra', NBCC: 'Capital Goods & Infra',
  TITAN: 'Consumer Discretionary', VMM: 'Retail', TRENT: 'Retail', DMART: 'Retail', ABFRL: 'Retail', BATAINDIA: 'Consumer Discretionary', ASIANPAINT: 'Paints & Chemicals', BERGEPAINT: 'Paints & Chemicals', PIDILITIND: 'Paints & Chemicals',
  BHARTIARTL: 'Telecom', IDEA: 'Telecom', VODAFONEIDEA: 'Telecom', TATACOMM: 'Telecom', INDUSTOWEL: 'Telecom',
  NTPC: 'Power & Utilities', POWERGRID: 'Power & Utilities', TATAPOWER: 'Power & Utilities', ADANIPOWER: 'Power & Utilities', JSWENERGY: 'Power & Utilities', TORNTPOWER: 'Power & Utilities', NHPC: 'Power & Utilities', SINGHAL: 'Power & Utilities',
  TATASTEEL: 'Metals & Mining', HINDALCO: 'Metals & Mining', JSWSTEEL: 'Metals & Mining', VEDL: 'Metals & Mining', COALINDIA: 'Metals & Mining', NMDC: 'Metals & Mining', NALCO: 'Metals & Mining', JINDALSTEL: 'Metals & Mining', SAIL: 'Metals & Mining',
  ULTRACEMCO: 'Cement & Construction', GRASIM: 'Cement & Construction', SHREECEM: 'Cement & Construction', ACC: 'Cement & Construction', AMBUJACEM: 'Cement & Construction', DALBHARAT: 'Cement & Construction', JKCE: 'Cement & Construction',
  ADANIENT: 'Diversified', ADANIPORTS: 'Infrastructure & Ports', ADANIGREEN: 'Power & Utilities', ADANITRANS: 'Infrastructure & Ports', ADANIDETER: 'Diversified', GMRINFRA: 'Infrastructure & Ports', GVKPOWER: 'Power & Utilities', INDIGO: 'Aviation & Logistics', CONCOR: 'Aviation & Logistics', VRLLOG: 'Aviation & Logistics', DELHIVERY: 'Aviation & Logistics',
  BALKRISIND: 'Tyres & Rubber', MRF: 'Tyres & Rubber', APOLLOTYRE: 'Tyres & Rubber', CEAT: 'Tyres & Rubber',
  JUBLFOOD: 'Food & Beverages', DEVYANI: 'Food & Beverages', SAPPHIRE: 'Food & Beverages', HALDIRAM: 'Food & Beverages',
  ZEEL: 'Media & Entertainment', SUNNETWORK: 'Media & Entertainment', PVRINOX: 'Media & Entertainment', TV18BCST: 'Media & Entertainment',
  GODREJPROP: 'Real Estate', DLF: 'Real Estate', OBEROIRLTY: 'Real Estate', PRESTIGE: 'Real Estate', PHNXHOUSING: 'Real Estate', LODHA: 'Real Estate', BRIGADE: 'Real Estate',
  UPL: 'Chemicals & Fertilizers', TATACHEM: 'Chemicals & Fertilizers', AARTIIND: 'Chemicals & Fertilizers', DEEPAKNTR: 'Chemicals & Fertilizers', PIIND: 'Chemicals & Fertilizers', SRF: 'Chemicals & Fertilizers', NAVINFLUOR: 'Chemicals & Fertilizers',
  VARDHMAN: 'Textiles', WELSPUNLIV: 'Textiles', TRIDENT: 'Textiles', ARVIND: 'Textiles', ABCOTS: 'Textiles',
};

const SECTOR_KEYWORDS = [
  ['Banking', /\b(bank|banking|co-?op bank|gramin bank)\b/i],
  ['NBFC & Finance', /\b(finance|financial|financier|investment|capital|housing finance|lease|hire purchase|credit|wealth|broking|securities|asset management|mutual fund)\b/i],
  ['Insurance', /\b(insurance|life insurance|general insurance|assurance)\b/i],
  ['IT Services', /\b(software|information technology|infotech|technologies|tech solutions|it services|digital|cyber|systems|consultancy services)\b/i],
  ['Pharma & Healthcare', /\b(pharma|pharmaceutical|medicare|healthcare|medical|biotech|bioscience|life science|vaccine|diagnostic|remedies|drugs|labs|laboratories)\b/i],
  ['Hospitals', /\b(hospital|health centre|clinic|healthcare services)\b/i],
  ['Automobile', /\b(motors|motor|automobile|auto|vehicles|cars|scooter|two wheeler|tractors)\b/i],
  ['Auto Ancillary', /\b(auto ancillar|auto component|tyre|rubber|forging|automotive|transmission|bearings)\b/i],
  ['FMCG', /\b(consumer goods|unilever|foods|beverages|dairy|edible oil|soap|detergent|cosmetic|personal care|tobacco|confectionery|distiller|brewery)\b/i],
  ['Food & Beverages', /\b(food|restaurant|hotel|hospitality|brewery|distiller|catering|snacks|sugar|tea|coffee)\b/i],
  ['Oil & Gas', /\b(petroleum|oil|gas|refinery|refining|lng|pipeline|fuel|petrochem)\b/i],
  ['Power & Utilities', /\b(power|electric|energy|utility|utilities|thermal|hydro|renewable|solar|wind|transmission|generation)\b/i],
  ['Metals & Mining', /\b(steel|iron|metal|metals|mining|coal|aluminium|aluminum|copper|zinc|ore|alloy|minerals|tubes)\b/i],
  ['Cement & Construction', /\b(cement|concrete|clinker|construction materials)\b/i],
  ['Capital Goods & Infra', /\b(engineering|infrastructure|construction|machinery|equipment|electricals|industrial|infra|projects|civil|contracts|heavy)\b/i],
  ['Defence & Aerospace', /\b(defence|defense|aerospace|shipyard|ordnance|aircraft)\b/i],
  ['Chemicals & Fertilizers', /\b(chemical|chemicals|fertilizer|fertilisers|pesticide|agrochem|polymer|petrochem|dyes|paint|coating)\b/i],
  ['Real Estate', /\b(real estate|realty|properties|housing|estate|builders|township|land)\b/i],
  ['Textiles', /\b(textile|textiles|garment|apparel|spinning|weaving|fabric|yarn|cotton|silk)\b/i],
  ['Retail', /\b(retail|stores|shopping|apparel retail|electronic retail|supermarket|mart)\b/i],
  ['Consumer Discretionary', /\b(watches|jewellery|jewelry|footwear|leather|furniture|lifestyle|luxury|toys|stationery)\b/i],
  ['Telecom', /\b(telecom|telecommunication|mobile|communications|broadband|tower)\b/i],
  ['Media & Entertainment', /\b(media|entertainment|broadcast|television|newspaper|publishing|cinema|film|music|digital media)\b/i],
  ['Aviation & Logistics', /\b(airline|aviation|airport|logistics|shipping|transport|ports|freight|courier|warehousing)\b/i],
  ['Paper & Packaging', /\b(paper|packaging|board|printing|convertor)\b/i],
  ['Plastics & Polymers', /\b(plastic|polymer|packaging|pet|resin)\b/i],
  ['Agriculture & Allied', /\b(agri|agriculture|seeds|poultry|dairy|farming|plantation|rubber|tea|sugar|coffee)\b/i],
  ['Education', /\b(education|learning|academy|school|university|training)\b/i],
  ['Diversified', /\b(enterprises|industries|holding|conglomerate|group|ventures)\b/i],
];

export function classifySector(symbol, name) {
  if (SECTOR_OVERRIDES[symbol]) return SECTOR_OVERRIDES[symbol];
  for (const [sector, re] of SECTOR_KEYWORDS) {
    if (re.test(name || '')) return sector;
  }
  return 'Other / Diversified';
}

// High-liquidity NSE priority universe for fast live scans (NIFTY 50/100/200 + F&O heavyweights)
export const PRIORITY_SYMBOLS = [
  'RELIANCE','HDFCBANK','ICICIBANK','SBIN','BHARTIARTL','ITC','INFY','TCS','LT','TATAMOTORS',
  'AXISBANK','KOTAKBANK','HINDUNILVR','BAJFINANCE','MARUTI','SUNPHARMA','TITAN','M&M','ASIANPAINT',
  'ULTRACEMCO','NTPC','POWERGRID','TATASTEEL','HINDALCO','ONGC','BPCL','NESTLEIND','HCLTECH','WIPRO',
  'TECHM','CIPLA','DRREDDY','DIVISLAB','BHARATFORG','BAJAJ-AUTO','EICHERMOT','HEROMOTOCO','TVSMOTOR',
  'GRASIM','ADANIENT','ADANIPORTS','JSWSTEEL','COALINDIA','VEDL','ZOMATO','PAYTM','DLF','GODREJPROP',
  'TRENT','DMART','BRITANNIA','DABUR','GODREJCP','MARICO','COLPAL','TATACONSUM','PIDILITIND','BERGEPAINT',
  'APOLLOHOSP','MAXHEALTH','FORTIS','LUPIN','AUROPHARMA','BIOCON','TORNTPHARM','ZYDUSLIFE','GLENMARK',
  'BEL','HAL','BDL','MAZDOCK','SIEMENS','ABB','CUMMINSIND','LTIM','PERSISTENT','COFORGE','MPHASIS','LTTS',
  'TATAELXSI','INDUSINDBK','PNB','BANKBARODA','FEDERALBNK','IDFCFIRSTB','BANDHANBNK','CANBK','UNIONBANK',
  'BAJAJFINSV','HDFCLIFE','SBILIFE','ICICIPRULI','SHRIRAMFIN','CHOLAFIN','MUTHOOTFIN','PFC','REC','IRFC',
  'GAIL','IOCL','HPCL','PETRONET','TATAPOWER','JSWENERGY','TORNTPOWER','NHPC','ADANIGREEN','ADANIPOWER',
  'JINDALSTEL','SAIL','NMDC','NALCO','SHREECEM','ACC','AMBUJACEM','DALBHARAT','UPL','TATACHEM','AARTIIND',
  'PIIND','SRF','NAVINFLUOR','DEEPAKNTR','BALKRISIND','MRF','APOLLOTYRE','CEAT','ASHOKLEY','BOSCHLTD',
  'INDIGO','CONCOR','GMRINFRA','IRCON','NBCC','TITAGARH','VBL','JUBLFOOD','POLICYBZR','ABCAPITAL',
  'HONEYWELL','CUMMINSIND','ZEEL','PVRINOX','SUNNETWORK','OBEROIRLTY','PRESTIGE','LODHA','BRIGADE',
  'HINDALCO','VARDHMAN','WELSPUNLIV','TRIDENT','ARVIND','VMM','ABFRL','BATAINDIA','EMALTD','TATACHEM',
];

let masterCache = null;

function readMasterFile(filePath, board, rowKey) {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  return parseCSV(raw).map(r => {
    const symbol = (r['SYMBOL'] || '').trim().toUpperCase();
    const name = (r[rowKey] || r['NAME OF COMPANY'] || '').trim();
    if (!symbol) return null;
    return {
      symbol,
      name,
      companyName: name,
      series: (r['SERIES'] || 'EQ').trim(),
      board,
      isin: (r['ISIN NUMBER'] || r['ISIN_NUMBER'] || '').trim(),
      listedOn: (r['DATE OF LISTING'] || '').trim(),
      paidUpValue: parseNumber(r['PAID UP VALUE']),
      faceValue: parseNumber(r['FACE VALUE']),
      marketLot: parseNumber(r['MARKET LOT']) || 1,
      sector: classifySector(symbol, name),
    };
  }).filter(Boolean);
}

export function loadMaster() {
  if (masterCache) return masterCache;
  const main = readMasterFile(MAIN_CSV, 'Main Board', 'NAME OF COMPANY');
  const sme = readMasterFile(SME_CSV, 'SME', 'NAME_OF_COMPANY');
  const map = new Map();
  for (const row of [...main, ...sme]) {
    if (!map.has(row.symbol)) map.set(row.symbol, row);
  }
  masterCache = [...map.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
  return masterCache;
}

export function getMasterEntry(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  return loadMaster().find(x => x.symbol === sym) || null;
}

export async function refreshMaster() {
  const results = {};
  for (const [key, url] of Object.entries(NSE_URLS)) {
    try {
      const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: '*/*' } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const text = await resp.text();
      if (!text.includes('SYMBOL')) throw new Error('Unexpected CSV format');
      const out = key === 'main' ? MAIN_CSV : SME_CSV;
      fs.writeFileSync(out, text, 'utf8');
      results[key] = { ok: true, bytes: Buffer.byteLength(text), url };
    } catch (e) {
      results[key] = { ok: false, error: e.message, url };
    }
  }
  masterCache = null;
  loadMaster();
  return { refreshedAt: new Date().toISOString(), totalSymbols: loadMaster().length, results };
}

export function searchMaster({ q = '', sector = '', board = '', series = '', page = 1, limit = 50 } = {}) {
  let list = loadMaster();
  const query = String(q || '').trim().toLowerCase();
  if (query) list = list.filter(x => x.symbol.toLowerCase().includes(query) || x.name.toLowerCase().includes(query) || x.isin.toLowerCase().includes(query));
  if (sector && sector !== 'ALL') list = list.filter(x => x.sector === sector);
  if (board && board !== 'ALL') list = list.filter(x => x.board === board);
  if (series && series !== 'ALL') list = list.filter(x => x.series === series);
  const p = Math.max(1, Number(page) || 1);
  const lim = Math.min(500, Math.max(1, Number(limit) || 50));
  return {
    total: list.length,
    page: p,
    limit: lim,
    pages: Math.ceil(list.length / lim),
    symbols: list.slice((p - 1) * lim, p * lim),
  };
}

export function sectorList() {
  const counts = new Map();
  for (const s of loadMaster()) counts.set(s.sector, (counts.get(s.sector) || 0) + 1);
  return [...counts.entries()].map(([sector, count]) => ({ sector, count })).sort((a, b) => b.count - a.count);
}
