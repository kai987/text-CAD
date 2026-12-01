"""Editable text in CAD applications and embedded text in the print PDF."""
import os
from pathlib import Path

FONT = Path(os.environ.get("TEXT_CAD_CJK_FONT", "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"))
# LibreCAD 2.2 resolves a DXF STYLE by its name against its bundled stroke fonts.
# CAD readers with TrueType support use the font filename in the same STYLE.
DXF_CJK_STYLE = "kst32b"
