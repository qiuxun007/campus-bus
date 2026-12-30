# -*- coding: utf-8 -*-
"""组装实验报告 docx"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)

from docbuilder import ReportBuilder  # noqa: E402
import content_ch1  # noqa: E402
import content_ch2a  # noqa: E402
import content_ch2b  # noqa: E402
import content_ch2c  # noqa: E402
import content_ch3  # noqa: E402
import content_ch4  # noqa: E402

DEFAULT_OUT = os.path.join(ROOT, '校车接送任务管理系统-实验报告.docx')
# 可选：python build_report.py <输出docx路径>；用于原报告被 Word/WPS 占用时另存新版
OUT = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_OUT


def main():
    rb = ReportBuilder(
        fig_dir=os.path.join(ROOT, 'docs', 'figures'),
        shot_dir=os.path.join(ROOT, 'docs', 'screenshots'),
    )
    rb.cover('校车接送任务管理系统')
    rb.toc_section('1-3')
    rb.body_section()
    chapters = [
        ('ch1', content_ch1.blocks()),
        ('ch2a', content_ch2a.blocks()),
        ('ch2b', content_ch2b.blocks()),
        ('ch2c', content_ch2c.blocks()),
        ('ch3', content_ch3.blocks()),
        ('ch4', content_ch4.blocks()),
    ]
    for name, blocks in chapters:
        rb.render(blocks)
        print('rendered', name, len(blocks), 'blocks')
    rb.save(OUT)
    print('saved', OUT, os.path.getsize(OUT))


if __name__ == '__main__':
    main()
