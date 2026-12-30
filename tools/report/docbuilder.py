# -*- coding: utf-8 -*-
"""实验报告 docx 排版引擎：样式、封面、自动目录域、分节页码、块渲染。"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BODY_FONT_CN = '宋体'
HEAD_FONT_CN = '黑体'
LATIN_FONT = 'Times New Roman'
CODE_FONT = 'Consolas'
CODE_FONT_CN = '宋体'



# ---------------------------------------------------------------- OOXML 有序插入
PPR_ORDER = ['pStyle','keepNext','keepLines','pageBreakBefore','framePr','widowControl','numPr',
             'suppressLineNumbers','pBdr','shd','tabs','suppressAutoHyphens','kinsoku','wordWrap',
             'overflowPunct','topLinePunct','autoSpaceDE','autoSpaceDN','bidi','adjustRightInd',
             'snapToGrid','spacing','ind','contextualSpacing','mirrorIndents','suppressOverlap','jc',
             'textDirection','textAlignment','textboxTightWrap','outlineLvl','divId','cnfStyle','rPr',
             'sectPr','pPrChange']
TCPR_ORDER = ['cnfStyle','tcW','gridSpan','hMerge','vMerge','tcBorders','shd','noWrap','tcMar',
              'textDirection','tcFitText','vAlign','hideMark']
TBLPR_ORDER = ['tblStyle','tblpPr','tblOverlap','bidiVisual','tblStyleRowBandSize','tblStyleColBandSize',
               'tblW','jc','tblCellSpacing','tblInd','tblBorders','shd','tblLayout','tblCellMar','tblLook']
SECTPR_ORDER = ['footnotePr','endnotePr','type','pgSz','pgMar','paperSrc','pgBorders','lnNumType',
                'pgNumType','cols','formProt','vAlign','noEndnote','titlePg','textDirection','bidi',
                'rtlGutter','docGrid','printerSettings','sectPrChange']


def insert_ordered(parent, el, order):
    """按 schema 顺序插入/替换 parent 下的子元素 el（order 为本地名列表，不含 w: 前缀）"""
    local = el.tag.split('}')[-1]
    # 移除同名旧元素
    for old in parent.findall(el.tag):
        parent.remove(old)
    idx = order.index(local)
    later = set(order[idx + 1:])
    for i, child in enumerate(list(parent)):
        cl = child.tag.split('}')[-1]
        if cl in later:
            parent.insert(i, el)
            return el
    parent.append(el)
    return el


def set_run_font(run, cn=BODY_FONT_CN, latin=LATIN_FONT, size=None, bold=None, color=None):
    run.font.name = latin
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.append(rFonts)
    rFonts.set(qn('w:ascii'), latin)
    rFonts.set(qn('w:hAnsi'), latin)
    rFonts.set(qn('w:eastAsia'), cn)
    rFonts.set(qn('w:cs'), latin)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)


def set_style_font(style, cn, latin, size, bold=False, color='000000'):
    style.font.name = latin
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = RGBColor.from_string(color)
    rPr = style.element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.append(rFonts)
    rFonts.set(qn('w:ascii'), latin)
    rFonts.set(qn('w:hAnsi'), latin)
    rFonts.set(qn('w:eastAsia'), cn)
    rFonts.set(qn('w:cs'), latin)


def add_shading(paragraph, fill):
    pPr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill)
    insert_ordered(pPr, shd, PPR_ORDER)


def add_borders(paragraph, color='D0D7DE', left_only=False, left_color=None, sz=4, left_sz=18):
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    sides = ['left'] if left_only else ['top', 'left', 'bottom', 'right']
    for side in sides:
        el = OxmlElement(f'w:{side}')
        el.set(qn('w:val'), 'single')
        el.set(qn('w:sz'), str(left_sz if side == 'left' else sz))
        el.set(qn('w:space'), '4')
        el.set(qn('w:color'), (left_color or color) if side == 'left' else color)
        pBdr.append(el)
    insert_ordered(pPr, pBdr, PPR_ORDER)


def add_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill)
    insert_ordered(tcPr, shd, TCPR_ORDER)


def add_field_run(paragraph, field_code, placeholder='1', size=None, cn=BODY_FONT_CN):
    run = paragraph.add_run()
    set_run_font(run, cn=cn, size=size)
    fld1 = OxmlElement('w:fldChar')
    fld1.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = f' {field_code} '
    fld2 = OxmlElement('w:fldChar')
    fld2.set(qn('w:fldCharType'), 'separate')
    t = OxmlElement('w:t')
    t.text = placeholder
    fld3 = OxmlElement('w:fldChar')
    fld3.set(qn('w:fldCharType'), 'end')
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)
    run._r.append(t)
    run._r.append(fld3)
    return run


def set_page_number_format(section, fmt='decimal', start=1):
    sectPr = section._sectPr
    pgNumType = sectPr.find(qn('w:pgNumType'))
    if pgNumType is None:
        pgNumType = OxmlElement('w:pgNumType')
    insert_ordered(sectPr, pgNumType, SECTPR_ORDER)
    pgNumType.set(qn('w:fmt'), fmt)
    pgNumType.set(qn('w:start'), str(start))


class ReportBuilder:
    def __init__(self, fig_dir, shot_dir):
        self.fig_dir = fig_dir
        self.shot_dir = shot_dir
        self.doc = Document()
        self._setup_page()
        self._setup_styles()
        self.first_chapter = True

    # ------------------------------------------------------------------ 页面与样式
    def _setup_page(self):
        s = self.doc.sections[0]
        s.page_width = Cm(21.0)
        s.page_height = Cm(29.7)
        s.top_margin = Cm(2.54)
        s.bottom_margin = Cm(2.54)
        s.left_margin = Cm(3.0)
        s.right_margin = Cm(2.8)
        s.header_distance = Cm(1.5)
        s.footer_distance = Cm(1.6)

    def _setup_styles(self):
        styles = self.doc.styles
        # Normal
        normal = styles['Normal']
        set_style_font(normal, BODY_FONT_CN, LATIN_FONT, 12)
        pf = normal.paragraph_format
        pf.line_spacing = 1.5
        pf.space_before = Pt(0)
        pf.space_after = Pt(0)
        pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

        # Heading 1
        h1 = styles['Heading 1']
        set_style_font(h1, HEAD_FONT_CN, LATIN_FONT, 18, bold=True, color='0F172A')
        h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        h1.paragraph_format.space_before = Pt(6)
        h1.paragraph_format.space_after = Pt(20)
        h1.paragraph_format.line_spacing = 1.3
        h1.paragraph_format.keep_with_next = True

        h2 = styles['Heading 2']
        set_style_font(h2, HEAD_FONT_CN, LATIN_FONT, 15, bold=True, color='1E3A8A')
        h2.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        h2.paragraph_format.space_before = Pt(16)
        h2.paragraph_format.space_after = Pt(6)
        h2.paragraph_format.line_spacing = 1.3
        h2.paragraph_format.keep_with_next = True

        h3 = styles['Heading 3']
        set_style_font(h3, HEAD_FONT_CN, LATIN_FONT, 13, bold=True, color='0F172A')
        h3.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        h3.paragraph_format.space_before = Pt(10)
        h3.paragraph_format.space_after = Pt(4)
        h3.paragraph_format.line_spacing = 1.3
        h3.paragraph_format.keep_with_next = True

        from docx.enum.style import WD_STYLE_TYPE
        # 图注 / 表注
        cap = styles.add_style('Caption CN', WD_STYLE_TYPE.PARAGRAPH)
        cap.base_style = normal
        set_style_font(cap, BODY_FONT_CN, LATIN_FONT, 10.5, bold=True, color='334155')
        cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap.paragraph_format.first_line_indent = Pt(0)
        cap.paragraph_format.space_before = Pt(4)
        cap.paragraph_format.space_after = Pt(10)
        cap.paragraph_format.line_spacing = 1.2

        # 代码块
        code = styles.add_style('Code Block', WD_STYLE_TYPE.PARAGRAPH)
        set_style_font(code, CODE_FONT_CN, CODE_FONT, 9, color='1F2937')
        cpf = code.paragraph_format
        cpf.first_line_indent = Pt(0)
        cpf.left_indent = Cm(0.15)
        cpf.right_indent = Cm(0.15)
        cpf.line_spacing = 1.05
        cpf.space_before = Pt(2)
        cpf.space_after = Pt(8)
        cpf.alignment = WD_ALIGN_PARAGRAPH.LEFT

        # 提示词块
        prompt = styles.add_style('Prompt Block', WD_STYLE_TYPE.PARAGRAPH)
        set_style_font(prompt, '楷体', LATIN_FONT, 10.5, color='1E3A8A')
        ppf = prompt.paragraph_format
        ppf.first_line_indent = Pt(0)
        ppf.left_indent = Cm(0.15)
        ppf.right_indent = Cm(0.15)
        ppf.line_spacing = 1.3
        ppf.space_before = Pt(4)
        ppf.space_after = Pt(8)

        # 测试效果块
        result = styles.add_style('Result Block', WD_STYLE_TYPE.PARAGRAPH)
        set_style_font(result, BODY_FONT_CN, LATIN_FONT, 10.5, color='065F46')
        rpf = result.paragraph_format
        rpf.first_line_indent = Pt(0)
        rpf.left_indent = Cm(0.15)
        rpf.right_indent = Cm(0.15)
        rpf.line_spacing = 1.3
        rpf.space_before = Pt(4)
        rpf.space_after = Pt(8)

    # ------------------------------------------------------------------ 封面 / 目录 / 分节
    def cover(self, subtitle='校车接送任务管理系统'):
        doc = self.doc
        for _ in range(4):
            p = doc.add_paragraph()
            p.paragraph_format.line_spacing = 1.0

        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run('《Web前端架构设计》课程设计')
        set_run_font(r, cn=HEAD_FONT_CN, size=28, bold=True, color='0F172A')

        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(10)
        r = p.add_run('实  验  报  告')
        set_run_font(r, cn=HEAD_FONT_CN, size=22, bold=True, color='1E3A8A')

        for _ in range(3):
            p = doc.add_paragraph()
            p.paragraph_format.line_spacing = 1.2

        # 信息表（无边框，仅值区下划线）
        fields = [
            ('案例名称', subtitle),
            ('班    级', ''),
            ('学    号', ''),
            ('姓    名', ''),
        ]
        table = doc.add_table(rows=len(fields), cols=2)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        widths = [Cm(3.4), Cm(9.6)]
        for i, (label, value) in enumerate(fields):
            row = table.rows[i]
            row.height = Cm(1.6)
            for j, txt in enumerate((label, value)):
                cell = row.cells[j]
                cell.width = widths[j]
                cell.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
                cp = cell.paragraphs[0]
                cp.paragraph_format.first_line_indent = Pt(0)
                cp.paragraph_format.line_spacing = 1.2
                cp.alignment = WD_ALIGN_PARAGRAPH.LEFT if j == 0 else WD_ALIGN_PARAGRAPH.CENTER
                run = cp.add_run(txt)
                if j == 0:
                    set_run_font(run, cn=HEAD_FONT_CN, size=16, bold=True)
                else:
                    set_run_font(run, cn='楷体', size=16)
                if j == 1:
                    # 值区域加下边线
                    tcPr = cell._tc.get_or_add_tcPr()
                    borders = OxmlElement('w:tcBorders')
                    bottom = OxmlElement('w:bottom')
                    bottom.set(qn('w:val'), 'single')
                    bottom.set(qn('w:sz'), '8')
                    bottom.set(qn('w:space'), '0')
                    bottom.set(qn('w:color'), '334155')
                    borders.append(bottom)
                    insert_ordered(tcPr, borders, TCPR_ORDER)

        for _ in range(4):
            p = doc.add_paragraph()
            p.paragraph_format.line_spacing = 1.2

        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run('二零二七年 一 月 六 日')
        set_run_font(r, cn=HEAD_FONT_CN, size=16, bold=False)

        # 封面页脚留空
        sec = doc.sections[0]
        sec.footer.is_linked_to_previous = False

    def toc_section(self, levels='1-3'):
        doc = self.doc
        sec = doc.add_section(WD_SECTION.NEW_PAGE)
        sec.footer.is_linked_to_previous = False
        set_page_number_format(sec, 'lowerRoman', 1)
        self._footer_page(sec, 'roman')

        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(18)
        r = p.add_run('目    录')
        set_run_font(r, cn=HEAD_FONT_CN, size=18, bold=True, color='0F172A')

        # TOC 域
        p = doc.add_paragraph()
        p.paragraph_format.first_line_indent = Pt(0)
        p.paragraph_format.line_spacing = 1.4
        run = p.add_run()
        set_run_font(run, size=11)
        fld1 = OxmlElement('w:fldChar')
        fld1.set(qn('w:fldCharType'), 'begin')
        fld1.set(qn('w:dirty'), 'true')
        instr = OxmlElement('w:instrText')
        instr.set(qn('xml:space'), 'preserve')
        instr.text = f' TOC \\o "{levels}" \\h \\z \\u '
        fld2 = OxmlElement('w:fldChar')
        fld2.set(qn('w:fldCharType'), 'separate')
        t = OxmlElement('w:t')
        t.text = '目录将在 Word 中自动生成并更新。'
        fld3 = OxmlElement('w:fldChar')
        fld3.set(qn('w:fldCharType'), 'end')
        run._r.append(fld1)
        run._r.append(instr)
        run._r.append(fld2)
        run._r.append(t)
        run._r.append(fld3)

    def body_section(self):
        doc = self.doc
        sec = doc.add_section(WD_SECTION.NEW_PAGE)
        sec.footer.is_linked_to_previous = False
        set_page_number_format(sec, 'decimal', 1)
        self._footer_page(sec, 'arabic')

    def _footer_page(self, sec, kind):
        footer = sec.footer
        p = footer.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.first_line_indent = Pt(0)
        if kind == 'arabic':
            r = p.add_run('— ')
            set_run_font(r, size=9.5, color='64748B')
            add_field_run(p, 'PAGE', '1', size=9.5)
            r = p.add_run(' —')
            set_run_font(r, size=9.5, color='64748B')
        else:
            add_field_run(p, 'PAGE', 'i', size=9.5)

    # ------------------------------------------------------------------ 内容块
    def h1(self, text):
        p = self.doc.add_paragraph(style='Heading 1')
        if not self.first_chapter:
            p.paragraph_format.page_break_before = True
        self.first_chapter = False
        r = p.add_run(text)
        set_run_font(r, cn=HEAD_FONT_CN, latin=LATIN_FONT, size=18, bold=True, color='0F172A')

    def h2(self, text):
        p = self.doc.add_paragraph(style='Heading 2')
        r = p.add_run(text)
        set_run_font(r, cn=HEAD_FONT_CN, latin=LATIN_FONT, size=15, bold=True, color='1E3A8A')

    def h3(self, text):
        p = self.doc.add_paragraph(style='Heading 3')
        r = p.add_run(text)
        set_run_font(r, cn=HEAD_FONT_CN, latin=LATIN_FONT, size=13, bold=True, color='0F172A')

    def p(self, text, indent=True):
        p = self.doc.add_paragraph()
        p.paragraph_format.first_line_indent = Pt(24) if indent else Pt(0)
        r = p.add_run(text)
        set_run_font(r, size=12)
        return p

    def lead(self, label, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.first_line_indent = Pt(24)
        r = p.add_run(label)
        set_run_font(r, size=12, bold=True, color='1E3A8A')
        r2 = p.add_run(text)
        set_run_font(r2, size=12)
        return p

    def bullets(self, items):
        for it in items:
            p = self.doc.add_paragraph()
            p.paragraph_format.first_line_indent = Pt(0)
            p.paragraph_format.left_indent = Cm(0.74)
            p.paragraph_format.space_after = Pt(1)
            r = p.add_run('• ' + it)
            set_run_font(r, size=11.5)

    def code(self, text, lang=None):
        p = self.doc.add_paragraph(style='Code Block')
        add_shading(p, 'F6F8FA')
        add_borders(p, color='D0D7DE', sz=4)
        lines = text.strip('\n').split('\n')
        for i, line in enumerate(lines):
            r = p.add_run(line if line else ' ')
            set_run_font(r, cn=CODE_FONT_CN, latin=CODE_FONT, size=9, color='1F2937')
            if i != len(lines) - 1:
                r.add_break()
        return p

    def prompt(self, title, text):
        p = self.doc.add_paragraph(style='Prompt Block')
        add_shading(p, 'EFF6FF')
        add_borders(p, left_only=True, left_color='2563EB', left_sz=18)
        r = p.add_run(title)
        set_run_font(r, cn='楷体', size=10.5, bold=True, color='1D4ED8')
        lines = text.strip('\n').split('\n')
        for line in lines:
            r.add_break()
            rr = p.add_run(line)
            set_run_font(rr, cn='楷体', size=10.5, color='1E3A8A')
        return p

    def result(self, text, label='测试效果：'):
        p = self.doc.add_paragraph(style='Result Block')
        add_shading(p, 'F0FDF4')
        add_borders(p, left_only=True, left_color='10B981', left_sz=18)
        r = p.add_run(label)
        set_run_font(r, cn=BODY_FONT_CN, size=10.5, bold=True, color='047857')
        r2 = p.add_run(text)
        set_run_font(r2, cn=BODY_FONT_CN, size=10.5, color='065F46')
        return p

    def note(self, text):
        p = self.doc.add_paragraph(style='Result Block')
        add_shading(p, 'F8FAFC')
        add_borders(p, left_only=True, left_color='94A3B8', left_sz=12)
        r = p.add_run(text)
        set_run_font(r, cn='楷体', size=10.5, color='475569')
        return p

    def image(self, rel_path, caption, width_cm=14.2):
        path = os.path.join(self.fig_dir, rel_path) if not os.path.isabs(rel_path) else rel_path
        if not os.path.exists(path):
            path = os.path.join(self.shot_dir, rel_path)
        if not os.path.exists(path):
            raise FileNotFoundError(path)
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.first_line_indent = Pt(0)
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        p.paragraph_format.line_spacing = 1.0
        run = p.add_run()
        run.add_picture(path, width=Cm(width_cm))
        cap = self.doc.add_paragraph(style='Caption CN')
        r = cap.add_run(caption)
        set_run_font(r, cn=BODY_FONT_CN, size=10.5, bold=True, color='334155')
        return p

    def table(self, caption, headers, rows, widths=None, font_size=9.5, first_col_bold=False):
        doc = self.doc
        cap = doc.add_paragraph(style='Caption CN')
        cap.paragraph_format.space_before = Pt(8)
        cap.paragraph_format.space_after = Pt(3)
        cap.paragraph_format.keep_with_next = True
        r = cap.add_run(caption)
        set_run_font(r, cn=BODY_FONT_CN, size=10.5, bold=True, color='334155')

        table = doc.add_table(rows=1 + len(rows), cols=len(headers))
        table.style = 'Table Grid'
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        tblPr = table._tbl.tblPr
        layout = OxmlElement('w:tblLayout')
        layout.set(qn('w:type'), 'fixed')
        insert_ordered(tblPr, layout, TBLPR_ORDER)

        if widths is None:
            total = 15.2
            widths = [total / len(headers)] * len(headers)
        else:
            total = sum(widths)
            avail = 15.2
            if abs(total - avail) > 0.01:
                widths = [w * avail / total for w in widths]

        def fill_cell(cell, text, bold=False, color='0F172A', align=WD_ALIGN_PARAGRAPH.LEFT):
            cell.width = Cm(widths[ci[0]])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            cp = cell.paragraphs[0]
            cp.paragraph_format.first_line_indent = Pt(0)
            cp.paragraph_format.line_spacing = 1.15
            cp.paragraph_format.space_before = Pt(2)
            cp.paragraph_format.space_after = Pt(2)
            cp.alignment = align
            run = cp.add_run(str(text))
            set_run_font(run, cn=BODY_FONT_CN, latin=LATIN_FONT, size=font_size, bold=bold, color=color)

        # 表头
        hdr = table.rows[0]
        trPr = hdr._tr.get_or_add_trPr()
        tblHeader = OxmlElement('w:tblHeader')
        tblHeader.set(qn('w:val'), 'true')
        trPr.append(tblHeader)
        for j, h in enumerate(headers):
            ci = [j]
            cell = hdr.cells[j]
            fill_cell(cell, h, bold=True, color='1E3A8A', align=WD_ALIGN_PARAGRAPH.CENTER)
            add_cell_shading(cell, 'DBEAFE')

        for i, row in enumerate(rows):
            for j, val in enumerate(row):
                ci = [j]
                cell = table.rows[i + 1].cells[j]
                fill_cell(
                    cell,
                    val,
                    bold=(first_col_bold and j == 0),
                    align=WD_ALIGN_PARAGRAPH.CENTER if (j == 0 and len(str(val)) <= 10) else WD_ALIGN_PARAGRAPH.LEFT,
                )

        # 表后间距
        sp = doc.add_paragraph()
        sp.paragraph_format.line_spacing = 0.6
        sp.paragraph_format.space_after = Pt(2)
        return table

    def quote_title(self, text):
        """章内引言式小标题（黑体，无序号）"""
        p = self.doc.add_paragraph()
        p.paragraph_format.first_line_indent = Pt(0)
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        set_run_font(r, cn=HEAD_FONT_CN, size=12.5, bold=True, color='0F172A')
        return p

    def page_break(self):
        self.doc.add_page_break()

    def render(self, blocks):
        for b in blocks:
            kind = b[0]
            if kind == 'h1':
                self.h1(b[1])
            elif kind == 'h2':
                self.h2(b[1])
            elif kind == 'h3':
                self.h3(b[1])
            elif kind == 'p':
                self.p(b[1])
            elif kind == 'p0':
                self.p(b[1], indent=False)
            elif kind == 'lead':
                self.lead(b[1], b[2])
            elif kind == 'bullets':
                self.bullets(b[1])
            elif kind == 'code':
                self.code(b[1])
            elif kind == 'prompt':
                self.prompt(b[1], b[2])
            elif kind == 'result':
                self.result(b[1], b[2] if len(b) > 2 else '测试效果：')
            elif kind == 'note':
                self.note(b[1])
            elif kind == 'image':
                # ('image', path, caption, width)
                self.image(b[1], b[2], b[3] if len(b) > 3 else 14.2)
            elif kind == 'table':
                # ('table', caption, headers, rows, widths)
                self.table(b[1], b[2], b[3], b[4] if len(b) > 4 else None)
            elif kind == 'quote':
                self.quote_title(b[1])
            elif kind == 'break':
                self.page_break()
            else:
                raise ValueError(f'unknown block {kind}')

    def save(self, path):
        self.doc.save(path)
