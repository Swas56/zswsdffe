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
        ['Market', 'India (NSE demo universe)'],
        ['Backend', 'Node.js + Express (server/index.js)'],
        ['Frontend', 'React 18 + Vite (client/)'],
        ['Data', 'Built-in realistic demo data (replace with live vendor API)'],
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
        '<b>Disclaimer:</b> This software is an educational / decision-support demo using sample market data. '
        'It is <b>not</b> SEBI-registered investment advice and makes no guaranteed-return claims. '
        'Verify all signals with live exchange/broker data and enforce risk controls before trading.', S['note']))
    story.append(PageBreak())
    story.append(Paragraph('1. Product Overview', S['h1']))
    story.append(p('MarketSense India analyzes Indian market fundamentals, technicals, sentiment/momentum, market regime and options context, then produces transparent, risk-sized recommendations for swing/positional stocks, intraday trades, and defined-risk options strategies.'))
    story.append(Paragraph('1.1 Architecture', S['h2']))
    story.append(code_block(
        '[Data Sources] -> [Ingestion / loadMarketData()] -> [Feature & Indicator Layer]\n'
        '   -> [Fundamental | Technical | Sentiment | Regime | Risk Engines]\n'
        '   -> [Stock | Intraday | Options Recommendation Engines]\n'
        '   -> [Risk Sizing / Filters] -> [Express REST API] -> [React Dashboard]'))
    story.append(Paragraph('1.2 Analysis Modules', S['h2']))
    story.append(bullets([
        'Fundamentals: revenue & EPS growth, ROE/ROCE, operating margin, debt/equity, promoter pledge, valuation sanity and red flags.',
        'Technicals: EMA 20/50/200 trend, RSI(14), ATR(14), volume ratio vs 20D average, 20D breakout/range and invalidation levels.',
        'Sentiment/momentum: deterministic demo proxy derived from price action, relative volume and trend (replace with news/social feed).',
        'Market regime: NIFTY demo series trend + India VIX demo level -> Risk-on / Neutral / Risk-off, with a risk multiplier.',
        'Options: direction + IV rank selects defined-risk strategies (bull/bear debit & credit spreads, iron condor) with legs, lot size, max profit/loss, breakeven and exit rules.',
        'Risk & execution: liquidity filter, ATR-based stops, fixed-fraction position sizing, R:R minimums, daily-loss discipline and no-trade conditions.',
    ]))
    story.append(Paragraph('1.3 Scoring Models', S['h2']))
    story.append(code_block(
        'StockScore  = 0.40*Fundamental + 0.25*Technical + 0.15*SentimentNorm\n'
        '            + 0.10*RelativeStrength + 0.10*RiskQuality\n'
        'IntradayScore = 0.30*SetupQuality + 0.20*Liquidity + 0.20*VolumeMomentum\n'
        '              + 0.15*IndexAlignment + 0.15*RiskReward\n'
        'Options: Direction (technical + derivatives bias) x IV Environment (IV rank)\n'
        '         -> defined-risk strategy selection; confidence from technical/regime'))
    story.append(Paragraph('1.4 Recommendation Rules', S['h2']))
    story.append(bullets([
        'Stock: BUY when score >= 70, fundamental >= 60, technical >= 55 and uptrend; ACCUMULATE when score >= 60; AVOID on multiple red flags or poor risk quality.',
        'Intraday: LONG on uptrend + above VWAP proxy + RSI 52-70 + supportive index; SHORT on downtrend + below VWAP + RSI 30-48; NO TRADE in choppy ranges.',
        'Sizing: 0.5% risk per intraday trade (reference capital Rs 2,00,000), 0.25-1% for swing; stop/invalidation on every trade; max daily loss guideline 2%.',
        'Options: defined-risk only, no naked short options by default, prefer liquid strikes, check earnings/event calendar and exit rules.',
    ]))
    story.append(Paragraph('1.5 API Endpoints', S['h2']))
    story.append(code_block(
        'GET /api/health                  -> status\n'
        'GET /api/market/regime           -> NIFTY trend, VIX, risk multiplier\n'
        'GET /api/recommendations/stocks  -> ranked swing/positional stock picks\n'
        'GET /api/recommendations/intraday-> intraday setups with stops & qty\n'
        'GET /api/recommendations/options -> options strategies & payoff numbers\n'
        'GET /api/analysis/:symbol        -> combined analysis for one symbol'))
    story.append(Paragraph('1.6 Production Integration & Roadmap', S['h2']))
    story.append(bullets([
        'Phase 1 (done): demo data engines, stock recommendations, dashboard, risk rules.',
        'Phase 2 (intraday): real-time websocket quotes, live scanner, paper trading, daily-loss controls.',
        'Phase 3 (options): real NSE/broker option chain (OI, OI change, IV, bid-ask, Greeks), strategy builder.',
        'Phase 4 (maturity): backtesting with costs/slippage, broker execution adapter, performance analytics, SEBI compliance review.',
        'Data adapters to add: broker/vendor OHLCV (Zerodha/Upstox/Angel/Fyers/Dhan), NSE/BSE filings or licensed fundamentals, news + earnings/RBI calendar, symbol master & lot sizes.',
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
        '.gitignore\n'
        'README.md\n'
        'server/package.json, server/package-lock.json, server/index.js\n'
        'client/package.json, client/index.html, client/vite.config.js\n'
        'client/src/main.jsx, client/src/App.jsx, client/src/styles.css\n'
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
        'server/package.json',
        'server/index.js',
        'client/package.json',
        'client/index.html',
        'client/vite.config.js',
        'client/src/main.jsx',
        'client/src/styles.css',
        'client/src/App.jsx',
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
