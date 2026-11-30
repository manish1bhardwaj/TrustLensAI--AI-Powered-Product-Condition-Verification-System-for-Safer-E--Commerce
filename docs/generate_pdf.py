import re
import html
import subprocess
import os
import sys

def parse_markdown(md_text):
    lines = md_text.splitlines()
    html_lines = []
    in_code_block = False
    code_lang = ""
    code_lines = []
    in_table = False
    table_lines = []

    def flush_table():
        nonlocal in_table, table_lines, html_lines
        if not table_lines:
            in_table = False
            return
        
        rows = []
        is_header = True
        for line in table_lines:
            raw = line.strip()
            if not raw or not raw.startswith('|'):
                continue
            cells = [c.strip() for c in raw.strip('|').split('|')]
            # Check if separator row
            if all(re.match(r'^:?-+:?$', c) for c in cells if c):
                is_header = False
                continue
            
            row_html = "<tr>" + "".join(
                f"<th>{inline_format(c)}</th>" if is_header else f"<td>{inline_format(c)}</td>"
                for c in cells
            ) + "</tr>"
            rows.append(row_html)
            is_header = False
            
        html_lines.append('<div class="table-container"><table>' + "".join(rows) + "</table></div>")
        table_lines = []
        in_table = False

    def inline_format(text):
        # Escape html
        text = html.escape(text)
        # Bold + Italic
        text = re.sub(r'\*\*\*(.*?)\*\*\*', r'<strong><em>\1</em></strong>', text)
        text = re.sub(r'___(.*?)___', r'<strong><em>\1</em></strong>', text)
        # Bold
        text = re.sub(r'\*\*(.*?)\*\*', r'<strong>\1</strong>', text)
        text = re.sub(r'__(.*?)__', r'<strong>\1</strong>', text)
        # Italic
        text = re.sub(r'\*(.*?)\*', r'<em>\1</em>', text)
        text = re.sub(r'_(.*?)_', r'<em>\1</em>', text)
        # Code
        text = re.sub(r'`(.*?)`', r'<code>\1</code>', text)
        # Math inline
        text = re.sub(r'\$(.*?)\$', r'<span class="math">\1</span>', text)
        return text

    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        # Code block
        if stripped.startswith("```"):
            if in_code_block:
                code_content = html.escape("\n".join(code_lines))
                html_lines.append(f'<pre><code class="language-{code_lang}">{code_content}</code></pre>')
                code_lines = []
                in_code_block = False
            else:
                if in_table:
                    flush_table()
                in_code_block = True
                code_lang = stripped[3:].strip()
            i += 1
            continue

        if in_code_block:
            code_lines.append(line)
            i += 1
            continue

        # Tables
        if stripped.startswith('|') and '|' in stripped[1:]:
            in_table = True
            table_lines.append(stripped)
            i += 1
            continue
        elif in_table:
            flush_table()

        # Horizontal rule
        if re.match(r'^(\*{3,}|-{3,}|_{3,})$', stripped):
            html_lines.append('<hr/>')
            i += 1
            continue

        # Headings
        m_head = re.match(r'^(#{1,6})\s+(.*)$', stripped)
        if m_head:
            level = len(m_head.group(1))
            heading_text = inline_format(m_head.group(2))
            # Page break on major chapters
            extra_class = " chapter-break" if level == 1 and ("CHAPTER" in heading_text or "ABSTRACT" in heading_text or "TABLE OF CONTENTS" in heading_text or "REFERENCES" in heading_text or "CANDIDATE" in heading_text) else ""
            html_lines.append(f'<h{level} class="heading-{level}{extra_class}">{heading_text}</h{level}>')
            i += 1
            continue

        # Lists
        m_list = re.match(r'^(\*|-|\+)\s+(.*)$', stripped)
        if m_list:
            html_lines.append(f'<ul><li>{inline_format(m_list.group(2))}</li></ul>')
            i += 1
            continue

        m_num = re.match(r'^(\d+)\.\s+(.*)$', stripped)
        if m_num:
            html_lines.append(f'<ol start="{m_num.group(1)}"><li>{inline_format(m_num.group(2))}</li></ol>')
            i += 1
            continue

        # Empty line
        if not stripped:
            html_lines.append('<div class="spacer"></div>')
            i += 1
            continue

        # Regular paragraph
        html_lines.append(f'<p>{inline_format(stripped)}</p>')
        i += 1

    if in_table:
        flush_table()

    # Consolidate adjacent lists
    body = "\n".join(html_lines)
    body = re.sub(r'</ul>\s*<ul>', '', body)
    body = re.sub(r'</ol>\s*<ol[^>]*>', '', body)
    return body

def build_html_document(body_html):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>TrustLens AI - Major Project Report</title>
    <style>
        @page {{
            size: A4;
            margin: 22mm 18mm 22mm 18mm;
            @bottom-right {{
                content: counter(page);
            }}
        }}

        body {{
            font-family: "Times New Roman", Times, "Liberation Serif", serif;
            font-size: 11pt;
            line-height: 1.6;
            color: #111827;
            background: #ffffff;
            margin: 0;
            padding: 0;
        }}

        .chapter-break {{
            page-break-before: always;
            margin-top: 0 !important;
            padding-top: 15mm;
        }}

        h1, h2, h3, h4, h5, h6 {{
            font-family: "Calibri", "Segoe UI", Arial, sans-serif;
            color: #0f172a;
            font-weight: 700;
            page-break-after: avoid;
            margin-top: 1.4em;
            margin-bottom: 0.5em;
        }}

        h1.heading-1 {{
            font-size: 20pt;
            text-align: center;
            border-bottom: 2px solid #0f172a;
            padding-bottom: 8px;
            margin-bottom: 20px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }}

        h2.heading-2 {{
            font-size: 15pt;
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 4px;
            margin-top: 1.6em;
            color: #1e293b;
        }}

        h3.heading-3 {{
            font-size: 12.5pt;
            color: #334155;
            margin-top: 1.2em;
        }}

        h4.heading-4 {{
            font-size: 11pt;
            color: #475569;
        }}

        p {{
            margin: 0.6em 0;
            text-align: justify;
            text-justify: inter-word;
        }}

        .table-container {{
            width: 100%;
            margin: 1.2em 0;
            page-break-inside: avoid;
        }}

        table {{
            width: 100%;
            border-collapse: collapse;
            font-size: 9.5pt;
            font-family: "Segoe UI", Arial, sans-serif;
            page-break-inside: avoid;
        }}

        th, td {{
            border: 1px solid #94a3b8;
            padding: 6px 10px;
            text-align: left;
            vertical-align: top;
        }}

        th {{
            background-color: #f1f5f9;
            color: #0f172a;
            font-weight: 700;
        }}

        tr:nth-child(even) td {{
            background-color: #f8fafc;
        }}

        pre {{
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-left: 4px solid #0f172a;
            padding: 10px 14px;
            font-family: "Consolas", "Courier New", monospace;
            font-size: 9pt;
            line-height: 1.4;
            overflow-x: auto;
            white-space: pre-wrap;
            word-wrap: break-word;
            page-break-inside: avoid;
            margin: 1em 0;
        }}

        code {{
            font-family: "Consolas", "Courier New", monospace;
            font-size: 9.5pt;
            background: #f1f5f9;
            padding: 2px 4px;
            border-radius: 3px;
        }}

        pre code {{
            background: transparent;
            padding: 0;
        }}

        ul, ol {{
            margin: 0.5em 0 0.8em 1.8em;
            padding: 0;
        }}

        li {{
            margin-bottom: 0.3em;
        }}

        hr {{
            border: none;
            border-top: 1px solid #cbd5e1;
            margin: 2em 0;
        }}

        .math {{
            font-family: "Cambria Math", "Times New Roman", serif;
            font-style: italic;
        }}

        .spacer {{
            height: 0.4em;
        }}
    </style>
</head>
<body>
{body_html}
</body>
</html>
"""

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    md_file = os.path.join(base_dir, "TrustLens_AI_Complete_Major_Project_Report.md")
    html_file = os.path.join(base_dir, "report.html")
    pdf_file = os.path.join(base_dir, "TrustLens_AI_Complete_Major_Project_Report.pdf")

    print(f"Reading markdown from {md_file}...")
    with open(md_file, "r", encoding="utf-8") as f:
        md_text = f.read()

    print("Converting Markdown to academic formatted HTML...")
    body_html = parse_markdown(md_text)
    full_html = build_html_document(body_html)

    with open(html_file, "w", encoding="utf-8") as f:
        f.write(full_html)
    print(f"HTML generated at {html_file}")

    # Use Edge or Chrome headless to render to PDF
    browser_exe = None
    edge_path = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    chrome_path = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    if os.path.exists(edge_path):
        browser_exe = edge_path
    elif os.path.exists(chrome_path):
        browser_exe = chrome_path

    if not browser_exe:
        print("ERROR: Neither Edge nor Chrome found on system.")
        sys.exit(1)

    print(f"Printing PDF via headless browser: {browser_exe}...")
    cmd = [
        browser_exe,
        "--headless",
        "--disable-gpu",
        "--no-sandbox",
        "--run-all-compositor-stages-before-draw",
        f"--print-to-pdf={pdf_file}",
        html_file
    ]
    subprocess.run(cmd, check=True)

    if os.path.exists(pdf_file):
        size_bytes = os.path.getsize(pdf_file)
        print(f"SUCCESS: PDF created at {pdf_file} ({round(size_bytes / 1024, 1)} KB)")
    else:
        print("ERROR: PDF file was not created.")
        sys.exit(1)

if __name__ == "__main__":
    main()
