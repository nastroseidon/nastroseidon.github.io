#!/usr/bin/env python3
"""Validate and optionally publish a complete game artwork pack."""
import argparse, subprocess, tempfile, shutil
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

GAMES = {"ember-lanes":["EFLKBSW",[]],"jade-relay":["DPTFYJW",["jade-locked"]],"coin-vault":["KRSGVCW",["vault-open-1","vault-open-2","vault-open-3","vault-meter"]],"lantern-charms":["LFKPBQW",["charm-meter","boost-banner"]],"gust-garden":["PLBHSGW",["multiplier-badge"]],"savanna-respin":["LZGEAMW",["savanna-locked"]],"bison-relay":["EATFMBW",["bison-locked"]],"haunt-relay":["BMHKPOW",["haunt-locked"]]}
REPO = "nastroseidon/cards"

def run(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd, text=True).strip()

def validate(folder, game):
    symbols, extras = GAMES[game]
    expected = {"logo.png": (1024,384), "bg-portrait.jpg": (1080,1920),
                "bg-landscape.jpg": (1920,1080)}
    expected.update({f"symbols/{s}.png": (512,512) for s in symbols})
    expected.update({f"{s}.png": None for s in ["feature-intro","feature-outro","feature-banner","bonus-counter","win-celebration"]+extras})
    if game == "lantern-charms":
        for name in ["feature-intro.png","feature-outro.png"]:
            if not (folder/name).exists(): expected.pop(name)
    errors=[]
    for name, size in expected.items():
        p=folder/name
        try:
            with Image.open(p) as im:
                im.load()
                if im.format != ("JPEG" if name.endswith(".jpg") else "PNG"): errors.append(f"{name}: wrong format")
                if size and im.size != size: errors.append(f"{name}: expected {size}, got {im.size}")
                if name.endswith(".png") and not name.startswith("vault-open-"):
                    alpha=im.convert("RGBA").getchannel("A")
                    if alpha.getextrema()[0] == 255: errors.append(f"{name}: no transparent pixels")
        except Exception as e: errors.append(f"{name}: {e}")
    allowed=set(expected)|{"contact-sheet.jpg"}
    for p in folder.rglob("*"):
        if p.is_file() and p.relative_to(folder).as_posix() not in allowed: errors.append(f"Unexpected file: {p.relative_to(folder)}")
    if errors: raise SystemExit("\n".join(errors))
    return list(expected)

def contact(folder, names):
    w,h=240,200
    sheet=Image.new("RGB",(w*4,h*((len(names)+3)//4)), "#171923")
    draw=ImageDraw.Draw(sheet)
    for i,name in enumerate(names):
        with Image.open(folder/name) as im:
            thumb=ImageOps.contain(im.convert("RGBA"),(w-16,h-30))
            x=(i%4)*w+(w-thumb.width)//2; y=(i//4)*h+8
            sheet.paste(thumb,(x,y),thumb)
        draw.text(((i%4)*w+8,(i//4)*h+h-18),name,fill="white")
    sheet.save(folder/"contact-sheet.jpg",quality=92)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("game",choices=GAMES)
    p.add_argument("source",type=Path,help="Folder containing one game's assets")
    p.add_argument("--publish",action="store_true")
    a=p.parse_args()
    source=a.source.resolve()
    names=validate(source,a.game)
    contact(source,names)
    print(f"Validated {len(names)} assets; generated contact sheet.")
    if not a.publish: return
    branch="art/"+a.game
    with tempfile.TemporaryDirectory() as tmp:
        run("gh","repo","clone",REPO,tmp,"--","--branch","main","--single-branch")
        run("git","switch","-c",branch,cwd=tmp)
        dest=Path(tmp)/"art"/a.game
        if dest.exists(): raise SystemExit("Destination already exists; refusing to overwrite.")
        shutil.copytree(source,dest)
        run("git","add","--",f"art/{a.game}",cwd=tmp)
        run("git","commit","-m",f"Add original artwork for {a.game}",cwd=tmp)
        run("git","push","-u","origin",branch,cwd=tmp)
        print(run("gh","pr","create","--repo",REPO,"--base","main","--head",branch,"--title",f"Artwork: {a.game}","--body","Validated artwork pack and contact sheet for review.",cwd=tmp))

if __name__=="__main__": main()
