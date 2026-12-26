"""Generate a downloadable PDF of the MarketSense India project (design + source code)."""
import os
import re
import textwrap
from datetime import date
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Preformatted,
    PageBreak, Table, TableStyle, KeepTogether, HRFlowable, ListFlowable, ListItem
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'MarketSense-India-Project.pdf')

ACCENT = colors.HexColor('#9a6a2a')
DARK = colors.HexColor('#17232f')
MUTED = colors.HexColor('#5c7086')
CODE_BG = colors.HexColor('#f3f6f9')
LINE = colors.HexColor('#d4dde6')

styles = getSampleStyleSheet()
S = {}
S['title'] = ParagraphStyle('title', parent=styles['Title'], fontName='Helvetica-Bold',
                            fontSize=26, leading=32, textColor=DARK, spaceAfter=8)
S['subtitle'] = ParagraphStyle('subtitle', parent=styles['Normal'], fontName='Helvetica',
                               fontSize=12, leading=18, textColor=MUTED, alignment=TA_CENTER)
S['h1'] = ParagraphStyle('h1', parent=styles['Heading1'], fontName='Helvetica-Bold',
                         fontSize=17, leading=22, textColor=ACCENT, spaceBefore=14, spaceAfter=8)
S['h2'] = ParagraphStyle('h2', parent=styles['Heading2'], fontName='Helvetica-Bold',
                         fontSize=12.5, leading=17, textColor=DARK, spaceBefore=10, spaceAfter=5)
S['h3'] = ParagraphStyle('h3', parent=styles['Heading3'], fontName='Helvetica-Bold',
                         fontSize=10.5, leading=14, textColor=DARK, spaceBefore=8, spaceAfter=3)
S['body'] = ParagraphStyle('body', parent=styles['Normal'], fontName='Helvetica',
                           fontSize=9.5, leading=14, textColor=DARK, spaceAfter=6)
S['small'] = ParagraphStyle('small', parent=S['body'], fontSize=8.5, leading=12, textColor=MUTED)
S['bullet'] = ParagraphStyle('bullet', parent=S['body'], spaceAfter=3)
S['filehead'] = ParagraphStyle('filehead', parent=styles['Heading2'], fontName='Courier-Bold',
                               fontSize=10, leading=13, textColor=colors.white,
                               backColor=DARK, borderPadding=6, spaceBefore=8, spaceAfter=6)
S['code'] = ParagraphStyle('code', parent=styles['Code'], fontName='Courier',
                           fontSize=6.9, leading=8.6, textColor=colors.HexColor('#1c2a38'),
                           backColor=CODE_BG, borderPadding=4, spaceAfter=6)
S['note'] = ParagraphStyle('note', parent=S['body'], fontSize=9, leading=13,
                           textColor=colors.HexColor('#7a4b12'), backColor=colors.HexColor('#fff6e6'),
                           borderPadding=8, spaceBefore=6, spaceAfter=8)


def esc(text):
    return (text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))


def p(text, style='body'):
    return Paragraph(esc(text), S[style])


def bullets(items):
    return ListFlowable([ListItem(p(i, 'bullet'), leftIndent=10) for i in items],
                        bulletType='bullet', start='•', leftIndent=14, bulletFontSize=8)


def code_block(text, width_chars=112):
    lines = []
    for raw in text.replace('\r\n', '\n').replace('\t', '    ').split('\n'):
        if len(raw) <= width_chars:
            lines.append(raw)
        else:
            indent = len(raw) - len(raw.lstrip(' '))
            wrapped = textwrap.wrap(raw, width=width_chars, subsequent_indent=' ' * min(indent + 2, 20),
                                    break_long_words=True, break_on_hyphens=False)
            lines.extend(wrapped or [''])
    return Preformatted('\n'.join(lines) or ' ', S['code'])


def on_page(canvas, doc):
    canvas.saveState()
    w, h = A4
    canvas.setFillColor(ACCENT)
    canvas.rect(0, h - 10 * mm, w, 2.5 * mm, stroke=0, fill=1)
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(18 * mm, h - 16 * mm, 'MarketSense India  |  Project Documentation & Source Code')
    canvas.drawRightString(w - 18 * mm, h - 16 * mm, 'github.com/Swas56/zswsdffe')
    canvas.setStrokeColor(LINE)
    canvas.line(18 * mm, 15 * mm, w - 18 * mm, 15 * mm)
    canvas.drawString(18 * mm, 10 * mm, 'Educational / decision-support demo. Not SEBI-registered investment advice.')
    canvas.drawRightString(w - 18 * mm, 10 * mm, 'Page %d' % doc.page)
    canvas.restoreState()


def cover(canvas, doc):
    canvas.saveState()
    w, h = A4
    canvas.setFillColor(DARK)
    canvas.rect(0, h - 75 * mm, w, 75 * mm, stroke=0, fill=1)
    canvas.setFillColor(ACCENT)
    canvas.rect(0, h - 78 * mm, w, 3 * mm, stroke=0, fill=1)
    canvas.setFont('Helvetica-Bold', 30)
    canvas.setFillColor(colors.white)
    canvas.drawCentredString(w / 2, h - 40 * mm, 'MarketSense India')
    canvas.setFont('Helvetica', 13)
    canvas.setFillColor(colors.HexColor('#d6a85a'))
    canvas.drawCentredString(w / 2, h - 52 * mm, 'Project Documentation & Complete Source Code')
    canvas.setFont('Helvetica', 10)
    canvas.setFillColor(colors.HexColor('#c5d2df'))
    canvas.drawCentredString(w / 2, h - 63 * mm, 'Stock | Intraday | Options Decision Support for NSE')
    canvas.setFillColor(MUTED)
    canvas.setFont('Helvetica', 8)
    canvas.drawCentredString(w / 2, 10 * mm, 'Generated %s  |  Repository: https://github.com/Swas56/zswsdffe' % date.today().isoformat())
    canvas.restoreState()


def build():
    doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                          topMargin=22 * mm, bottomMargin=20 * mm,
                          title='MarketSense India - Project Documentation & Source Code',
                          author='Swas56')
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='normal')
    doc.addPageTemplates([
        PageTemplate(id='cover', frames=[frame], onPage=cover),
        PageTemplate(id='main', frames=[frame], onPage=on_page),
    ])

    story = []
    # Cover content (drawn over cover template)
    story.append(Spacer(1, 88 * mm))
    info = [
        ['Repository', 'https://github.com/Swas56/zswsdffe.git'],
        ['Branch', 'master'],
        ['Market', 'India (NSE) - full 3,254 listed equity universe'],
        ['Backend', 'Node.js + Express (server/index.js + engines/ + data/)'],
        ['Frontend', 'React 18 + Vite (client/src/ with 8 tabs)'],
        ['Data', 'Live Yahoo Finance OHLCV + NSE official CSV masters & deals (6-min cache, demo fallback)'],
        ['Analytics', 'Liquidity, Smart Money, Macro/Breadth/Sector Rotation, Knowledge Library'],
        ['Generated', date.today().isoformat()],
    ]
    t = Table(info, colWidths=[38 * mm, 118 * mm])
    t.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (1, 0), (1, -1), 'Courier'),
        ('FONTSIZE', (0, 0), (-1, -1), 8.5),
        ('TEXTCOLOR', (0, 0), (0, -1), ACCENT),
        ('TEXTCOLOR', (1, 0), (1, -1), DARK),
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f7f9fb')),
        ('GRID', (0, 0), (-1, -1), 0.4, LINE),
        ('LEFTPADDING', (0, 0), (-1, -1), 7),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(t)
    story.append(Spacer(1, 8 * mm))
    story.append(Paragraph(
        '<b>Disclaimer:</b> This software is an educational / personal decision-support tool. '
        'It is <b>not</b> SEBI-registered investment advice and makes no guaranteed-return claims. '
        'Live, cached, estimated and vendor-required data are labeled explicitly. '
        'Verify all signals with official exchange/broker data and enforce risk controls before trading.', S['note']))
    story.append(PageBreak())
    story.append(Paragraph('1. Product Overview', S['h1']))
    story.append(p('MarketSense India covers the full NSE listed equity universe (3,254 main-board + SME symbols) with live price/volume data, liquidity analytics, smart-money footprints, broad market knowledge, and rules-based stock, intraday and options decision support.'))
    story.append(Paragraph('1.1 Architecture', S['h2']))
    story.append(code_block(
        '[NSE Archives] EQUITY_L.csv, SME_EQUITY_L.csv, bulk.csv, block.csv\n'
        '[Yahoo Finance] .NS daily OHLCV + global indices/FX/commodities\n'
        '        -> [server/data/: csv.js, master.js, providers.js + TTL disk cache]\n'
        '        -> [server/engines/: indicators, liquidity, smartMoney, recommend, knowledge]\n'
        '        -> [Full-universe background scanner + Express REST API]\n'
        '        -> [React dashboard: 8 tabs + full symbol detail modal]'))
    story.append(Paragraph('1.2 Analysis Modules', S['h2']))
    story.append(bullets([
        'Symbol Master: official NSE main-board (2,663) + SME (591) CSVs, series (EQ/BE/BZ/ST/SM), ISIN, listing date, sector classifier; refreshable on demand.',
        'Technicals: EMA 20/50/200, RSI(14), ATR(14), VWAP(20D), 20D breakout/range, 5D/20D returns, relative strength vs NIFTY.',
        'Liquidity: 20D/5D traded value (Rs Cr), Amihud illiquidity, volume CV, zero-volume days, impact & spread bps, intraday/swing/F&O gates, risk + 5% ADV capped order sizing.',
        'Smart Money: OBV 20D slope, Chaikin Money Flow (10/20), accumulation/distribution divergence, up/down volume ratio, absorption days, and live NSE bulk & block deals with client-type classification (FII/MF/Insurance/Prop/HNI).',
        'Macro & Breadth: NIFTY trend + India VIX + USD/INR, crude, gold, S&P500, Nasdaq, US10Y, DXY; advancers/decliners, % above EMA20/50/200, sector rotation, events calendar, source registry.',
        'Fundamentals: curated demo ratios for 20 blue chips; explicitly flagged "not connected" for the rest of the universe until filings/vendor data is attached.',
        'Options: direction + indicative IV rank selects defined-risk strategies (bull/bear debit & credit spreads, iron condor) with legs, max profit/loss, breakeven and exit rules.',
        'Knowledge library: 12 articles covering liquidity, smart money, fundamentals, technicals, intraday, options/OI/PCR, regime, risk, Indian market structure, events and glossary.',
    ]))
    story.append(Paragraph('1.3 Scoring Models', S['h2']))
    story.append(code_block(
        'StockScore (verified fundamentals):\n'
        '  0.32*Fundamental + 0.22*Technical + 0.10*Liquidity + 0.08*SmartMoney\n'
        '  + 0.12*SentimentNorm + 0.08*RelativeStrength + 0.08*RiskQuality\n'
        'StockScore (rest of NSE - conviction capped, fundamentals unverified):\n'
        '  0.32*Technical + 0.18*Liquidity + 0.18*SmartMoney + 0.14*SentimentNorm\n'
        '  + 0.10*RelativeStrength + 0.08*RiskQuality\n'
        'IntradayScore = 0.24*Setup + 0.22*Liquidity + 0.18*VolumeMomentum\n'
        '              + 0.14*IndexAlignment + 0.12*SmartMoney + 0.10*RR\n'
        'LiquidityScore = log10(20D TradedValue Cr)*25 + VolumeStability*15\n'
        '                 + (1 - ImpactBps/100)*15 - ZeroVolDays*3   [clamped 0..100]\n'
        'SmartMoneyScore = 50 + CMF20*70 + OBV slope*0.25 + U/D volume*\n'
        '                  8 + divergence +/-8 + NSE deal net inflow +/-22'))
    story.append(Paragraph('1.4 Recommendation Rules', S['h2']))
    story.append(bullets([
        'Liquidity gates first: intraday needs >= Rs 25 Cr/day 20D traded value and impact <= 45 bps; swing needs >= Rs 5 Cr/day; illiquid names are AVOID / NO TRADE.',
        'Stock: BUY requires verified fundamentals >= 60, technical >= 55, uptrend, smart money >= 50 and score >= 68; ACCUMULATE at score >= 62 with passing liquidity.',
        'Intraday: LONG on uptrend + above VWAP proxy + RSI 52-70 + supportive index + smart money >= 45; SHORT on downtrend + below VWAP + RSI 30-48; NO TRADE in choppy ranges or distribution.',
        'Sizing: 0.5% risk per intraday trade (reference capital Rs 2,00,000), 0.25-1% for swing; quantity also capped at 5% of 20D ADV; stop/invalidation on every trade; max daily loss 2%.',
        'Options: defined-risk only, no naked short options, prefer liquid strikes, check earnings/expiry/RBI calendar and exit rules.',
    ]))
    story.append(Paragraph('1.5 API Endpoints', S['h2']))
    story.append(code_block(
        'GET  /api/health, /api/universe, /api/market/regime, /api/market/macro\n'
        'POST /api/refresh/master, /api/scan/start    | GET /api/scan/status\n'
        'GET  /api/recommendations/stocks, /intraday, /options\n'
        'GET  /api/analysis/:symbol, /api/liquidity/:symbol\n'
        'GET  /api/smart-money/:symbol, /api/smart-money/deals\n'
        'GET  /api/knowledge, /api/knowledge/articles, /api/knowledge/articles/:id'))
    story.append(Paragraph('1.6 Production Integration & Roadmap', S['h2']))
    story.append(bullets([
        'Phase 1 (done): full NSE symbol master, live Yahoo/NSE ingestion with cache & fallback, stock/intraday/options engines, React dashboard.',
        'Phase 2 (done): liquidity & smart-money engines, bulk/block deal classification, full-universe scanner, breadth/sector rotation, knowledge library & macro strip.',
        'Phase 3 (adapters): full-universe fundamentals from NSE/BSE filings or licensed vendor; live order-book depth, delivery % and FII/DII stock holdings from broker/exchange.',
        'Phase 4 (adapters): real NSE/broker option chain (OI, OI change, IV, bid-ask, Greeks, max pain, true lot sizes), news & earnings calendar.',
        'Phase 5 (maturity): backtesting with costs/slippage, paper trading, broker execution adapter, performance analytics, SEBI compliance review.',
    ]))

    story.append(PageBreak())
    story.append(Paragraph('2. How to Run (Windows / PowerShell)', S['h1']))
    story.append(code_block(
        '# 1) API server (port 5000)\n'
        'cd "C:\\Users\\ratre\\OneDrive\\Documents\\Default Project\\server"\n'
        'npm.cmd install\n'
        'npm.cmd run dev\n\n'
        '# 2) Frontend (new terminal, port 5173)\n'
        'cd "C:\\Users\\ratre\\OneDrive\\Documents\\Default Project\\client"\n'
        'npm.cmd install\n'
        'npm.cmd run dev\n\n'
        '# Open http://localhost:5173'))
    story.append(p('Note: use npm.cmd on this Windows machine because PowerShell script execution for npm.ps1 is restricted.', 'small'))
    story.append(Paragraph('2.1 Repository Structure', S['h2']))
    story.append(code_block(
        '.gitignore, README.md, MarketSense-India.code-workspace, .vscode/*\n'
        'data/nse_equity_master.csv, nse_sme_master.csv, nse_bulk_deals.csv, nse_block_deals.csv\n'
        'data/cache/*  (runtime cache, gitignored)\n'
        'server/index.js, server/package.json\n'
        'server/data/csv.js, master.js, providers.js\n'
        'server/engines/indicators.js, liquidity.js, smartMoney.js, recommend.js, knowledge.js\n'
        'server/knowledge/articles.json\n'
        'client/package.json, index.html, vite.config.js\n'
        'client/src/main.jsx, App.jsx, api.js, styles.css\n'
        'client/src/components/Common.jsx, RecommendationCards.jsx, UniverseTab.jsx,\n'
        '  LiquidityTab.jsx, SmartMoneyTab.jsx, KnowledgeTab.jsx, MethodologyTab.jsx\n'
        'docs/generate_project_pdf.py, MarketSense-India-Project.pdf'))
    story.append(Paragraph('2.2 Git & GitHub', S['h2']))
    story.append(code_block(
        'git remote -v\n'
        'origin  https://github.com/Swas56/zswsdffe.git (fetch/push)\n\n'
        'git push origin master   # -> Everything up-to-date'))

    story.append(PageBreak())
    story.append(Paragraph('3. Complete Source Code', S['h1']))
    story.append(p('The following pages contain the exact source files committed to the repository (excluding generated package-lock.json and node_modules).', 'small'))

    files = [
        'README.md',
        '.gitignore',
        'MarketSense-India.code-workspace',
        '.vscode/settings.json',
        '.vscode/tasks.json',
        '.vscode/extensions.json',
        'server/package.json',
        'server/index.js',
        'server/data/csv.js',
        'server/data/master.js',
        'server/data/providers.js',
        'server/engines/indicators.js',
        'server/engines/liquidity.js',
        'server/engines/smartMoney.js',
        'server/engines/recommend.js',
        'server/engines/knowledge.js',
        'server/knowledge/articles.json',
        'client/package.json',
        'client/index.html',
        'client/vite.config.js',
        'client/src/main.jsx',
        'client/src/api.js',
        'client/src/styles.css',
        'client/src/App.jsx',
        'client/src/components/Common.jsx',
        'client/src/components/RecommendationCards.jsx',
        'client/src/components/UniverseTab.jsx',
        'client/src/components/LiquidityTab.jsx',
        'client/src/components/SmartMoneyTab.jsx',
        'client/src/components/KnowledgeTab.jsx',
        'client/src/components/MethodologyTab.jsx',
        'docs/generate_project_pdf.py',
    ]
    for rel in files:
        path = os.path.join(ROOT, *rel.split('/'))
        if not os.path.isfile(path):
            continue
        with open(path, 'r', encoding='utf-8', errors='replace') as f:
            content = f.read()
        story.append(Spacer(1, 2 * mm))
        story.append(Paragraph(rel, S['filehead']))
        story.append(code_block(content))

    doc.build(story)
    print('Wrote', OUT, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    build()
