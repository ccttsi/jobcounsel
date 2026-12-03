"""위젯 장면(animated-vector) 생성기 — 실행: cd android/app/src/main/res && python3 ../../../../tools/scenes.py
또렷한 모양 + 높은 투명도(번짐 겹 없음). 움직임은 이동·회전·확대·투명도만(경로 따라가기 금지).
흔들기 효과(scatter·shower)는 한 번만 재생하는 짧은 장면이다."""
import os

def circle(cx, cy, r): return f"M{cx-r},{cy} a{r},{r} 0 1,0 {2*r},0 a{r},{r} 0 1,0 {-2*r},0"
def ell(cx, cy, rx, ry): return f"M{cx+rx},{cy} A{rx},{ry} 0 1,1 {cx-rx},{cy} A{rx},{ry} 0 1,1 {cx+rx},{cy}"
def A(x): return f"{max(0, min(255, int(x*255))):02X}"

def oa(prop, a, b, ms, mode="reverse", interp="accelerate_decelerate", off=0, rep="infinite"):
    o = f' android:startOffset="{off}"' if off else ""
    r = f' android:repeatCount="{rep}" android:repeatMode="{mode}"' if rep != "0" else ""
    return (f'<objectAnimator android:propertyName="{prop}" android:valueFrom="{a}" android:valueTo="{b}" '
            f'android:valueType="floatType" android:duration="{ms}"{r}{o} '
            f'android:interpolator="@android:interpolator/{interp}" />')

def once(prop, a, b, ms, interp="decelerate_cubic", off=0):
    return oa(prop, a, b, ms, interp=interp, off=off, rep="0")

def tgt(name, *anims):
    inner = anims[0] if len(anims) == 1 else "<set>" + "".join(anims) + "</set>"
    return f'    <target android:name="{name}"><aapt:attr name="android:animation">{inner}</aapt:attr></target>\n'

def wrap(groups, targets, comment, vname=None):
    vn = f' android:name="{vname}"' if vname else ""
    return f'''<?xml version="1.0" encoding="utf-8"?>
<!-- {comment}
     흰색으로 그리고 카드 색으로 물들인다. 글자보다 «뒤»에 있도록 모양은 또렷하게 두되 많이 투명하게 했다.
     움직임은 이동·회전·확대·투명도만(렌더 스레드에서 돈다, 경로 따라가기 금지). 생성기: android/tools/scenes.py -->
<animated-vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt">
    <aapt:attr name="android:drawable">
        <vector{vn} android:width="360dp" android:height="200dp" android:viewportWidth="360" android:viewportHeight="200">
{groups}        </vector>
    </aapt:attr>
{targets}</animated-vector>
'''

BODY = "M-16,0 C-10,-8.5 6,-9 17,0 C6,9 -10,8.5 -16,0 Z"
TAIL = "M-14,0 L-26,-8.5 L-22.5,0 L-26,8.5 Z"
FIN = "M-2,-5.5 L4,-11 L7,-4.5 Z"

def fishpaths(a, ind):
    return (f'{ind}<path android:fillColor="#{a}FFFFFF" android:pathData="{BODY}" />\n'
            f'{ind}<path android:fillColor="#{a}FFFFFF" android:pathData="{FIN}" />\n')

# ── 브리핑: 어항 ──
def tank(fa, ba, beam):
    g = ""; t = ""
    for k, (d, ms) in enumerate([("M150,0 L200,0 L150,200 L92,200 Z", 5200), ("M268,0 L300,0 L258,200 L214,200 Z", 7000)]):
        g += f'            <path android:name="l{k}" android:fillColor="#FFFFFFFF" android:fillAlpha="{beam[0]}" android:pathData="{d}" />\n'
        t += tgt(f"l{k}", oa("fillAlpha", beam[0], beam[1], ms))
    fish = [("f1", 62, 15000, 22, 3900, 1.5, False, 1.0, 1300, 420),
            ("f2", 122, 19000, 18, 4700, 1.15, True, 0.85, 1500, 480),
            ("f3", 40, 23000, 14, 3300, 0.9, False, 0.7, 1100, 380)]
    for n, y, ms, wv, wms, sc, left, al, sw, tl in fish:
        a = A(fa*al); x0, x1 = (420, -60) if left else (-60, 420)
        ind = "                            "
        g += f'''            <group android:name="{n}" android:translateX="{x0}" android:translateY="{y}">
                <group android:name="{n}y">
                    <group android:scaleX="{-sc if left else sc}" android:scaleY="{sc}">
                        <group android:name="{n}w">
{fishpaths(a, ind)}                            <group android:name="{n}t" android:pivotX="-14" android:pivotY="0">
                                <path android:fillColor="#{a}FFFFFF" android:pathData="{TAIL}" />
                            </group>
                        </group>
                    </group>
                </group>
            </group>
'''
        t += tgt(n, oa("translateX", x0, x1, ms, "restart", "linear"))
        t += tgt(n+"y", oa("translateY", -wv, wv, wms))
        t += tgt(n+"w", oa("rotation", -6, 6, sw))
        t += tgt(n+"t", oa("rotation", -22, 22, tl))
    for k, (x, r, ms, sx, sms) in enumerate([(206, 2.8, 5200, 7, 1300), (232, 2.0, 6800, 5, 1700), (262, 3.4, 6000, 8, 1500),
                                             (298, 2.4, 7600, 6, 1900), (330, 3.0, 5600, 7, 1400), (180, 2.2, 8200, 5, 2100)]):
        g += f'''            <group android:name="b{k}" android:translateX="{x}" android:translateY="214">
                <group android:name="b{k}x">
                    <path android:name="b{k}p" android:fillColor="#{A(ba)}FFFFFF" android:pathData="{circle(0,0,r)}" />
                </group>
            </group>
'''
        t += tgt(f"b{k}", oa("translateY", 214, -14, ms, "restart", "linear"))
        t += tgt(f"b{k}x", oa("translateX", -sx, sx, sms))
        t += tgt(f"b{k}p", oa("fillAlpha", 1, 0, ms, "restart", "accelerate_quad"))
    return wrap(g, t, "브리핑 = 어항: 물고기 셋이 서로 다른 속도·물결로 지나가고(꼬리·몸 흔들림), 공기방울이 흔들리며 올라가고, 물빛 줄기가 숨 쉰다.")

# ── 이머징: 궤도 관측 ──
def orbit(pa, ra, sa):
    cx, cy = 282, 78; g = ""; t = ""
    for k, (x, y, r, ms) in enumerate([(40,22,1.3,2600),(118,14,1.0,3400),(196,34,1.6,2200),(338,170,1.2,3000),
                                       (150,180,1.0,3800),(24,120,1.4,2900),(230,150,1.1,2500),(350,22,1.3,3600)]):
        g += f'            <path android:name="s{k}" android:fillColor="#{A(sa)}FFFFFF" android:fillAlpha="0.25" android:pathData="{circle(x,y,r)}" />\n'
        t += tgt(f"s{k}", oa("fillAlpha", 0.25, 1, ms))
    rings = [(46, 17), (76, 29), (108, 41)]
    for rx, ry in rings:
        g += f'            <path android:strokeColor="#{A(ra)}FFFFFF" android:strokeWidth="0.8" android:pathData="{ell(cx,cy,rx,ry)}" />\n'
    g += f'''            <group android:name="sun" android:pivotX="{cx}" android:pivotY="{cy}">
                <path android:fillColor="#{A(pa*0.35)}FFFFFF" android:pathData="{circle(cx,cy,15)}" />
                <path android:fillColor="#{A(pa)}FFFFFF" android:pathData="{circle(cx,cy,8)}" />
            </group>
'''
    t += tgt("sun", oa("scaleX", 1, 1.18, 2400), oa("scaleY", 1, 1.18, 2400))
    for n, (rx, ry), r, T in [("p1", rings[0], 7.5, 8000), ("p2", rings[1], 6.0, 14000), ("p3", rings[2], 8.5, 22000)]:
        moon = ""
        if n == "p2":
            moon = f'''                    <group android:name="m1">
                        <path android:fillColor="#{A(pa*0.9)}FFFFFF" android:pathData="{circle(13,0,2.4)}" />
                    </group>
'''
            t += tgt("m1", oa("rotation", 0, 360, 2600, "restart", "linear"))
        g += f'''            <group android:name="{n}x" android:translateX="{cx+rx}">
                <group android:name="{n}y" android:translateY="{cy}">
                    <path android:fillColor="#{A(pa*0.3)}FFFFFF" android:pathData="{circle(0,0,r*1.9)}" />
                    <path android:fillColor="#{A(pa)}FFFFFF" android:pathData="{circle(0,0,r)}" />
{moon}                </group>
            </group>
'''
        t += tgt(n+"x", oa("translateX", cx+rx, cx-rx, T//2))
        t += tgt(n+"y", oa("translateY", cy-ry, cy+ry, T//2, off=T//4))
    g += f'''            <group android:name="c1" android:translateX="-40" android:translateY="-10">
                <path android:name="c1p" android:fillColor="#{A(pa)}FFFFFF" android:pathData="M0,0 L-34,-12 L-34,-10 Z M-2.2,0 a2.2,2.2 0 1,0 4.4,0 a2.2,2.2 0 1,0 -4.4,0" />
            </group>
'''
    t += tgt("c1", oa("translateX", -40, 150, 9000, "restart", "decelerate_quad"), oa("translateY", -10, 62, 9000, "restart", "decelerate_quad"))
    t += tgt("c1p", oa("fillAlpha", 1, 0, 9000, "restart", "accelerate_cubic"))
    return wrap(g, t, "이머징 = 궤도 관측: 행성 셋이 서로 다른 주기(8·14·22초)로 타원 궤도를 돌고(가운데 별은 숨 쉼, 한 행성엔 위성), 별이 반짝이고 유성이 지나간다.")

# 흔들기 장면 공통: 끝나기 0.6초 전부터 장면 전체가 부드럽게 옅어진다(뚝 끊기지 않게). 위젯은 2.6초 뒤에 치운다.
# 위젯은 효과를 «돌아가는 표시 막대»(ProgressBar)에 담는다 — 장면이 끝나면 그 부품이 처음부터 다시 틀 수 있다.
# 그래서 장면 끝 뒤에 «아무것도 안 보이는 쉼»을 숨김 시각보다 넉넉히 길게 붙여, 다시 시작된 장면이 잘리는 일(뚝 끊김)을 막는다.
HOLD_MS = 6000
FADE = lambda: tgt("root", "<set>" + once("alpha", 1, 0, 600, "accelerate_decelerate", 1800)
                   + once("alpha", 0, 0, HOLD_MS, "linear", 2400) + "</set>")
HOLD = lambda: tgt("root", once("alpha", 1, 1, HOLD_MS, "linear"))

# ── 흔들기: 브리핑 = 물이 좌우로 철썩 출렁였다 잦아들고, 물고기 떼가 흩어지고, 공기방울이 솟는다 ──
def scatter(fa, ba):
    g = ""; t = ""
    # 출렁이는 물 덩어리: 물결 윗면을 가진 넓은 면이 좌우로 흔들리며 점점 잦아든다
    wave = "M-80,70 C-20,40 40,100 100,70 S220,40 280,70 S400,100 460,70 L460,230 L-80,230 Z"
    g += f'''            <group android:name="sl" android:translateY="30">
                <path android:name="slp" android:fillColor="#FFFFFFFF" android:fillAlpha="{ba*0.28:.2f}" android:pathData="{wave}" />
            </group>
'''
    swing = [(0, -44, 260), (-44, 34, 360), (34, -20, 380), (-20, 10, 420), (10, 0, 460)]
    seq = "".join(once("translateX", a, b, ms, "accelerate_decelerate", off) for (a, b, ms), off in
                  zip(swing, [0, 260, 620, 1000, 1420]))
    t += tgt("sl", "<set>" + seq + once("translateY", 30, 12, 700, "decelerate_quad") + once("translateY", 12, 40, 1100, "accelerate_decelerate", 700) + "</set>")
    darts = [(200, 90, 420, 30, 0.8), (170, 110, -60, 150, 0.7), (190, 80, 340, -40, 0.75), (160, 95, -50, 20, 0.85),
             (210, 115, 400, 210, 0.7), (175, 85, 60, -50, 0.65), (195, 105, 120, 240, 0.7), (185, 100, 420, 120, 0.8)]
    import math
    for k, (x0, y0, x1, y1, sc) in enumerate(darts):
        ang = math.degrees(math.atan2(y1-y0, x1-x0)); a = A(fa)
        g += f'''            <group android:name="d{k}" android:translateX="{x0}" android:translateY="{y0}">
                <group android:rotation="{ang:.0f}" android:scaleX="{sc}" android:scaleY="{sc}">
                    <path android:name="d{k}a" android:fillColor="#{a}FFFFFF" android:pathData="{BODY}" />
                    <path android:name="d{k}b" android:fillColor="#{a}FFFFFF" android:pathData="{TAIL}" />
                </group>
            </group>
'''
        ms = 900 + (k % 3) * 200
        t += tgt(f"d{k}", once("translateX", x0, x1, ms), once("translateY", y0, y1, ms))
        t += tgt(f"d{k}a", once("fillAlpha", 1, 0, ms + 300, "accelerate_quad"))
        t += tgt(f"d{k}b", once("fillAlpha", 1, 0, ms + 300, "accelerate_quad"))
    for k in range(14):
        x = 40 + k * 22; r = 2 + (k % 3); ms = 1100 + (k % 4) * 180; off = (k % 5) * 70
        g += f'''            <group android:name="q{k}" android:translateX="{x}" android:translateY="230">
                <path android:name="q{k}p" android:fillColor="#{A(ba)}FFFFFF" android:pathData="{circle(0,0,r)}" />
            </group>
'''
        t += tgt(f"q{k}", once("translateY", 230, -20, ms, "decelerate_quad", off))
        t += tgt(f"q{k}p", once("fillAlpha", 1, 0, ms + off, "accelerate_quad"))
    t += FADE()
    return wrap(g, t, "흔들기(브리핑·어항): 물이 좌우로 철썩 출렁였다 잦아들고, 물고기 떼가 사방으로 흩어지고, 공기방울이 솟구친다 — 한 번만, 끝 0.6초는 전체가 옅어진다.", "root")

# ── 흔들기: 이머징 = 워프 — 궤도 중심이 번쩍하고 빛줄기가 사방으로 쭉 뻗어 나간다 ──
def shower(pa, sa):
    g = ""; t = ""
    cx, cy = 282, 78
    import math
    # 중심 섬광: 커지며 사라진다
    g += f'''            <group android:name="fl" android:pivotX="{cx}" android:pivotY="{cy}" android:scaleX="0.3" android:scaleY="0.3">
                <path android:name="flp" android:fillColor="#FFFFFFFF" android:fillAlpha="0" android:pathData="{circle(cx,cy,26)}" />
            </group>
'''
    t += tgt("fl", once("scaleX", 0.3, 3.2, 900), once("scaleY", 0.3, 3.2, 900))
    t += tgt("flp", "<set>" + once("fillAlpha", 0, pa*0.55, 120, "linear") + once("fillAlpha", pa*0.55, 0, 780, "decelerate_quad", 120) + "</set>")
    # 빛줄기 18가닥: 중심에서 사방으로 길어지며 뻗어 나간다(바깥쪽으로 갈수록 가속)
    for k in range(18):
        ang = k * 20 + (7 if k % 2 else 0); off = (k % 6) * 60; ms = 800 + (k % 3) * 120
        g += f'''            <group android:translateX="{cx}" android:translateY="{cy}" android:rotation="{ang}">
                <group android:name="r{k}" android:translateX="8" android:scaleX="0.3">
                    <path android:name="r{k}p" android:fillColor="#{A(pa)}FFFFFF" android:fillAlpha="0" android:pathData="M0,-0.8 L34,-0.4 L34,0.4 L0,0.8 Z" />
                </group>
            </group>
'''
        t += tgt(f"r{k}", once("translateX", 8, 230, ms, "accelerate_quad", off), once("scaleX", 0.3, 2.2, ms, "accelerate_quad", off))
        t += tgt(f"r{k}p", "<set>" + once("fillAlpha", 0, 1, 120, "linear", off) + once("fillAlpha", 1, 0, ms - 120, "accelerate_quad", off + 120) + "</set>")
    for k, (x, y) in enumerate([(40,30),(120,20),(200,40),(330,160),(150,170),(30,130),(240,150),(345,30),(90,90),(300,120)]):
        g += f'            <path android:name="x{k}" android:fillColor="#{A(sa)}FFFFFF" android:fillAlpha="0" android:pathData="{circle(x,y,1.8)}" />\n'
        t += tgt(f"x{k}", oa("fillAlpha", 0, 1, 280, "reverse", "decelerate_quad", 300 + (k % 5) * 120, "1"))
    t += FADE()
    return wrap(g, t, "흔들기(이머징·우주): 워프 — 궤도 중심이 번쩍하고 빛줄기 열여덟 가닥이 사방으로 길어지며 뻗어 나가고, 별이 반짝인다 — 한 번만, 끝 0.6초는 전체가 옅어진다.", "root")

# ── 카드 넘김: 브리핑 = 누른 쪽 수면에서 물결 고리가 원근감 있게 퍼지고, 수면 결이 그 방향으로 흘러 잦아들며,
#    공기방울이 떠오를수록 빨라지고 흔들리다 수면에서 톡 터진다(실제 물의 움직임: 감속 확산 · 부력 가속 · 진폭 감쇠).
#    dir = -1: 다음 카드(▶, 오른쪽에서 시작해 왼쪽으로), +1: 이전 카드(◀, 왼쪽에서 오른쪽으로).
def turn_water(pa, dir):
    g = ""; t = ""
    ox = 292 if dir < 0 else 68          # 물결이 이는 자리(누른 단추 쪽)
    oy = 132
    # 1) 물결 고리 — 수면이라 납작한 타원(세로 0.38배). 퍼질수록 느려지고(decelerate_cubic) 선이 가늘어지며 옅어진다.
    for k, (off, dur, r, al) in enumerate([(0, 1150, 150, 1.0), (150, 1100, 132, 0.7), (300, 1050, 116, 0.45)]):
        g += f'''            <group android:translateX="{ox}" android:translateY="{oy}" android:scaleY="0.38">
                <group android:name="w{k}" android:scaleX="0.08" android:scaleY="0.08">
                    <path android:name="w{k}p" android:strokeColor="#{A(pa)}FFFFFF" android:strokeAlpha="0" android:strokeWidth="11" android:pathData="{circle(0,0,r)}" />
                    <path android:name="w{k}q" android:strokeColor="#{A(pa*0.45)}FFFFFF" android:strokeAlpha="0" android:strokeWidth="8" android:pathData="{circle(0,0,r-9)}" />
                </group>
            </group>
'''
        t += tgt(f"w{k}", once("scaleX", 0.08, 1, dur, "decelerate_cubic", off), once("scaleY", 0.08, 1, dur, "decelerate_cubic", off))
        for nm, a1 in ((f"w{k}p", al), (f"w{k}q", al)):
            t += tgt(nm, "<set>" + once("strokeAlpha", 0, a1, 90, "linear", off)
                     + once("strokeAlpha", a1, 0, dur - 90, "linear_out_slow_in", off + 90)
                     + once("strokeWidth", 11 if nm.endswith("p") else 8, 2.2 if nm.endswith("p") else 1.6, dur, "decelerate_quad", off) + "</set>")
    # 2) 수면 결 — 긴 사인 물결선 두 줄이 넘기는 방향으로 흘러가며(가까운 줄은 빠르고 진하게, 먼 줄은 느리고 옅게) 진폭이 잦아든다.
    for k, (y, wl, amp, spd, al, sw) in enumerate([(58, 72, 5.0, 1.0, 0.55, 1.6), (96, 96, 6.5, 0.7, 0.35, 1.3)]):
        n = int(560 / wl) + 2
        d = f"M{-wl*2},0"
        for i in range(n * 2):
            x = -wl * 2 + (i + 1) * wl / 2
            cy_ = -amp if i % 2 == 0 else amp
            d += f" Q{x - wl/4:.1f},{cy_ * 2:.1f} {x:.1f},0"
        shift = wl * spd * (-1 if dir < 0 else 1)
        off = 60 + k * 90
        g += f'''            <group android:name="s{k}" android:translateX="0" android:translateY="{y}">
                <group android:name="s{k}a" android:scaleY="1">
                    <path android:name="s{k}p" android:strokeColor="#{A(pa)}FFFFFF" android:strokeAlpha="0" android:strokeWidth="{sw}" android:strokeLineCap="round" android:pathData="{d}" />
                </group>
            </group>
'''
        t += tgt(f"s{k}", once("translateX", 0, shift, 1250, "decelerate_quad", off))
        t += tgt(f"s{k}a", once("scaleY", 1, 0.15, 1250, "decelerate_quad", off))
        t += tgt(f"s{k}p", "<set>" + once("strokeAlpha", 0, al, 220, "linear", off)
                 + once("strokeAlpha", al, 0, 1030, "linear_out_slow_in", off + 220) + "</set>")
    # 3) 공기방울 — 물결 자리 아래에서 생겨, 부력으로 점점 빨라지며(accelerate) 떠오르고, 좌우로 흔들리며 조금씩 커지다가 수면에서 톡 터진다.
    for k in range(10):
        bx = ox + (-1 if dir < 0 else 1) * (-34 + (k * 17) % 70)
        by = 186 - (k * 7) % 22
        rise = 70 + (k * 23) % 60
        life = 820 + (k * 97) % 320
        off = 40 + (k * 53) % 260
        r = 2.4 + (k % 3) * 1.1
        wob = 2.5 + (k % 2) * 1.5
        g += f'''            <group android:name="b{k}" android:translateX="{bx}" android:translateY="{by}">
                <group android:name="b{k}w" android:translateX="{-wob}">
                    <group android:name="b{k}s" android:scaleX="0.6" android:scaleY="0.6">
                        <path android:name="b{k}r" android:strokeColor="#{A(pa)}FFFFFF" android:strokeAlpha="0" android:strokeWidth="1.1" android:pathData="{circle(0,0,r)}" />
                        <path android:name="b{k}h" android:fillColor="#{A(pa)}FFFFFF" android:fillAlpha="0" android:pathData="{circle(-r*0.38, -r*0.38, r*0.28)}" />
                    </group>
                </group>
            </group>
'''
        t += tgt(f"b{k}", once("translateY", by, by - rise, life, "accelerate_quad", off))
        t += tgt(f"b{k}w", oa("translateX", -wob, wob, 210 + (k % 3) * 40, "reverse", "accelerate_decelerate", off, str(int(life / (210 + (k % 3) * 40)))))
        pop = off + life - 130
        t += tgt(f"b{k}s", "<set>" + once("scaleX", 0.6, 1.05, life - 130, "decelerate_quad", off) + once("scaleY", 0.6, 1.05, life - 130, "decelerate_quad", off)
                 + once("scaleX", 1.05, 1.6, 130, "decelerate_quad", pop) + once("scaleY", 1.05, 1.6, 130, "decelerate_quad", pop) + "</set>")
        for nm, prop in ((f"b{k}r", "strokeAlpha"), (f"b{k}h", "fillAlpha")):
            t += tgt(nm, "<set>" + once(prop, 0, 1, 160, "linear", off) + once(prop, 1, 0, 130, "linear_out_slow_in", pop) + "</set>")
    t += HOLD()
    side = "오른쪽(다음 카드)" if dir < 0 else "왼쪽(이전 카드)"
    return wrap(g, t, f"카드 넘김(브리핑·어항): {side} 수면에서 물결 고리가 원근감 있게 퍼지며 잦아들고, 수면 결이 그 방향으로 흘러가고, 공기방울이 떠올라 수면에서 톡 터진다. 끝난 뒤엔 보이지 않는 쉼(다시 재생 방지).", "root")

# ── 카드 넘김: 이머징 = 궤도 위로 빛의 꼬리가 휙 감겨 돌고, 불꽃 알갱이가 궤도를 따라 회전한다(빙글 도는 결) ──
#    dir = -1: 다음 카드(시계 반대 방향), +1: 이전 카드(시계 방향).
def turn_orbit(pa, dir):
    g = ""; t = ""
    cx, cy = 282, 78
    ms = 1000
    # 빛의 꼬리: 궤도 타원 위의 짧은 호(전체의 22%)가 궤도를 따라 감겨 돈다(trimPathOffset)
    for k, (rx, ry, off) in enumerate([(46, 17, 0), (76, 29, 70), (108, 41, 140)]):
        d = ell(cx, cy, rx, ry)
        a0, a1 = (0.0, -0.75) if dir < 0 else (0.0, 0.75)
        g += f'            <path android:name="t{k}" android:strokeColor="#{A(pa)}FFFFFF" android:strokeWidth="{2.6 - k*0.5:.1f}" android:strokeAlpha="0" android:strokeLineCap="round" android:trimPathStart="0" android:trimPathEnd="0.22" android:trimPathOffset="{(k*0.33)%1:.2f}" android:pathData="{d}" />\n'
        t += tgt(f"t{k}", "<set>" + once("trimPathOffset", round((k*0.33)%1, 2), round((k*0.33)%1 + a1, 2), ms, "decelerate_quad", off)
                 + once("strokeAlpha", 0, 1, 140, "linear", off) + once("strokeAlpha", 1, 0, ms - 140, "linear_out_slow_in", off + 140)
                 + once("trimPathEnd", 0.22, 0.04, ms, "linear_out_slow_in", off) + "</set>")
    # 불꽃 알갱이: 궤도 중심을 돌며 빠르게 감겨 나간다(납작한 궤도: 바깥 그룹이 세로 0.38배)
    for k in range(12):
        rad = 40 + (k % 4) * 22; a0 = k * 30; sweep = 150 * (-1 if dir < 0 else 1); off = (k % 4) * 50
        g += f'''            <group android:translateX="{cx}" android:translateY="{cy}" android:scaleY="0.38">
                <group android:name="s{k}" android:rotation="{a0}">
                    <path android:name="s{k}p" android:fillColor="#{A(pa)}FFFFFF" android:fillAlpha="0" android:pathData="{circle(rad,0,2.4 - (k%3)*0.5)}" />
                </group>
            </group>
'''
        t += tgt(f"s{k}", once("rotation", a0, a0 + sweep, ms - 100, "decelerate_quad", off))
        t += tgt(f"s{k}p", "<set>" + once("fillAlpha", 0, 1, 120, "linear", off) + once("fillAlpha", 1, 0, ms - 220, "linear_out_slow_in", off + 120) + "</set>")
    way = "시계 반대 방향(다음 카드)" if dir < 0 else "시계 방향(이전 카드)"
    t += HOLD()
    return wrap(g, t, f"카드 넘김(이머징·우주): 궤도 위로 빛의 꼬리가 {way}으로 감겨 돌고, 불꽃 알갱이가 궤도를 따라 회전한다. 나타날 때·사라질 때 옅어지며. 끝난 뒤엔 보이지 않는 쉼이 이어진다(다시 재생 방지).", "root")

# ── 전망: 나침반 관측대 — 아홉 동인 눈금이 차례로 켜지고, 바늘이 흔들리다 자리 잡고, 등고선이 천천히 흐른다 ──
OL_C = (282, 80)
NEEDLE = "M0,-30 L5.2,0 L0,30 L-5.2,0 Z"
NEEDLE_N = "M0,-30 L5.2,0 L-5.2,0 Z"

def ticks(a, ind, name="k", alpha0=None):
    """바깥 고리 위 아홉 눈금(40°마다, 위쪽부터). 각 눈금은 회전 그룹 안의 짧은 막대."""
    g = ""
    for k in range(9):
        fa = f' android:fillAlpha="{alpha0}"' if alpha0 is not None else ""
        g += (f'{ind}<group android:rotation="{k*40}">\n'
              f'{ind}    <path android:name="{name}{k}" android:fillColor="#{a}FFFFFF"{fa} android:pathData="M-1.6,-66 L1.6,-66 L1.2,-55 L-1.2,-55 Z" />\n'
              f'{ind}</group>\n')
    return g

def compass(na, ra, ka, ca):
    cx, cy = OL_C; g = ""; t = ""
    # 등고선: 왼쪽 넓은 곳을 가로지르는 완만한 곡선 셋이 서로 다른 속도로 좌우로 흐른다(지형도의 결)
    for k, (y, amp, ms, al) in enumerate([(52, 10, 9000, 1.0), (104, 13, 12000, 0.8), (156, 9, 10500, 0.6)]):
        d = f"M-40,{y} C40,{y-amp} 90,{y+amp} 160,{y} S280,{y-amp} 400,{y}"
        g += (f'            <group android:name="i{k}">\n'
              f'                <path android:strokeColor="#{A(ca*al)}FFFFFF" android:strokeWidth="1" android:strokeLineCap="round" android:pathData="{d}" />\n'
              f'            </group>\n')
        t += tgt(f"i{k}", oa("translateX", -14, 14, ms), oa("translateY", -3, 3, ms*2//3))
    # 관측점: 등고선 위 작은 점이 천천히 깜빡인다
    for k, (x, y, ms) in enumerate([(46, 50, 2600), (128, 104, 3400), (84, 156, 3000), (190, 60, 3800)]):
        g += f'            <path android:name="o{k}" android:fillColor="#{A(ca*1.6)}FFFFFF" android:fillAlpha="0.25" android:pathData="{circle(x,y,1.8)}" />\n'
        t += tgt(f"o{k}", oa("fillAlpha", 0.25, 1, ms))
    # 고리 둘
    g += f'            <path android:strokeColor="#{A(ra)}FFFFFF" android:strokeWidth="0.9" android:pathData="{circle(cx,cy,60)}" />\n'
    g += f'            <path android:strokeColor="#{A(ra*0.7)}FFFFFF" android:strokeWidth="0.7" android:pathData="{circle(cx,cy,38)}" />\n'
    # 안쪽 장미(얇은 네 꼭지): 아주 천천히 한 바퀴(60초)
    rose = "M0,-36 L2.4,-2.4 L36,0 L2.4,2.4 L0,36 L-2.4,2.4 L-36,0 L-2.4,-2.4 Z"
    g += (f'            <group android:name="rose" android:translateX="{cx}" android:translateY="{cy}" android:rotation="22">\n'
          f'                <path android:fillColor="#{A(ra*0.8)}FFFFFF" android:pathData="{rose}" />\n'
          f'            </group>\n')
    t += tgt("rose", oa("rotation", 22, 382, 60000, "restart", "linear"))
    # 아홉 눈금: 위쪽부터 차례로 켜졌다 꺼진다 — 아홉 동인을 차례로 훑는 결
    g += f'            <group android:translateX="{cx}" android:translateY="{cy}">\n'
    g += ticks(A(ka), "                ", "k", 0.3)
    g += '            </group>\n'
    for k in range(9):
        t += tgt(f"k{k}", oa("fillAlpha", 0.3, 1, 600, "reverse", "accelerate_decelerate", k*600))
    # 바늘: 크게 천천히 흔들리고(4.2초) 그 안에서 잘게 떨린다(1.3초) — 자리 잡으려는 나침반
    g += (f'            <group android:name="nd" android:translateX="{cx}" android:translateY="{cy}" android:rotation="-16">\n'
          f'                <group android:name="ndj">\n'
          f'                    <path android:fillColor="#{A(na*0.45)}FFFFFF" android:pathData="{NEEDLE}" />\n'
          f'                    <path android:fillColor="#{A(na)}FFFFFF" android:pathData="{NEEDLE_N}" />\n'
          f'                </group>\n'
          f'            </group>\n'
          f'            <path android:fillColor="#{A(na)}FFFFFF" android:pathData="{circle(cx,cy,3.2)}" />\n')
    t += tgt("nd", oa("rotation", -16, 24, 4200))
    t += tgt("ndj", oa("rotation", -3.5, 3.5, 1300))
    return wrap(g, t, "전망 = 나침반 관측대: 아홉 동인을 뜻하는 눈금 아홉이 위쪽부터 차례로 켜지고, 바늘이 흔들리며 자리 잡으려 하고, 안쪽 장미가 아주 천천히 돌고(60초), 왼쪽 등고선이 좌우로 흐른다.")

# ── 카드 넘김: 전망 = 눈금 고리가 한 칸(40°) 돌고, 바깥 고리를 훑는 빛이 지나가고, 바늘이 넘쳤다 되돌아와 선다 ──
#    dir = -1: 다음 카드(시계 방향 한 칸), +1: 이전 카드(시계 반대 방향 한 칸).
def turn_compass(pa, dir):
    cx, cy = OL_C; g = ""; t = ""
    sgn = 1 if dir < 0 else -1
    d = circle(cx, cy, 60)
    g += f'            <path android:name="sw" android:strokeColor="#{A(pa)}FFFFFF" android:strokeWidth="2.4" android:strokeAlpha="0" android:strokeLineCap="round" android:trimPathStart="0" android:trimPathEnd="0.16" android:trimPathOffset="0.5" android:pathData="{d}" />\n'
    t += tgt("sw", "<set>" + once("trimPathOffset", 0.5, round(0.5 - sgn*0.42, 2), 900, "decelerate_quad")
             + once("strokeAlpha", 0, 1, 120, "linear") + once("strokeAlpha", 1, 0, 780, "linear_out_slow_in", 120)
             + once("trimPathEnd", 0.16, 0.03, 900, "linear_out_slow_in") + "</set>")
    g += f'            <group android:name="kr" android:translateX="{cx}" android:translateY="{cy}" android:rotation="0">\n'
    g += ticks(A(pa), "                ", "q", 0)
    g += '            </group>\n'
    t += tgt("kr", once("rotation", 0, sgn*40, 820, "decelerate_cubic"))
    for k in range(9):
        off = k*30
        t += tgt(f"q{k}", "<set>" + once("fillAlpha", 0, 1, 140, "linear", off) + once("fillAlpha", 1, 0, 760, "linear_out_slow_in", off + 140) + "</set>")
    g += (f'            <group android:name="nd" android:translateX="{cx}" android:translateY="{cy}">\n'
          f'                <path android:name="ndp" android:fillColor="#{A(pa)}FFFFFF" android:fillAlpha="0" android:pathData="{NEEDLE_N}" />\n'
          f'            </group>\n')
    seq = [(0, sgn*52, 260), (sgn*52, sgn*30, 220), (sgn*30, sgn*44, 200), (sgn*44, sgn*40, 220)]
    off = 0; parts = ""
    for a, b, ms in seq:
        parts += once("rotation", a, b, ms, "accelerate_decelerate", off); off += ms
    t += tgt("nd", "<set>" + parts + "</set>")
    t += tgt("ndp", "<set>" + once("fillAlpha", 0, 1, 100, "linear") + once("fillAlpha", 1, 0, 500, "linear_out_slow_in", 700) + "</set>")
    g += (f'            <group android:name="pr" android:translateX="{cx}" android:translateY="{cy}" android:scaleX="0.2" android:scaleY="0.2">\n'
          f'                <path android:name="prp" android:strokeColor="#{A(pa*0.7)}FFFFFF" android:strokeWidth="2" android:strokeAlpha="0" android:pathData="{circle(0,0,60)}" />\n'
          f'            </group>\n')
    t += tgt("pr", once("scaleX", 0.2, 1.25, 1000, "decelerate_cubic"), once("scaleY", 0.2, 1.25, 1000, "decelerate_cubic"))
    t += tgt("prp", "<set>" + once("strokeAlpha", 0, 1, 90, "linear") + once("strokeAlpha", 1, 0, 910, "linear_out_slow_in", 90) + "</set>")
    t += HOLD()
    way = "시계 방향(다음 카드)" if dir < 0 else "시계 반대 방향(이전 카드)"
    return wrap(g, t, f"카드 넘김(전망·나침반): 아홉 눈금이 {way}으로 한 칸(40°) 돌고, 바깥 고리를 훑는 빛이 지나가고, 바늘이 넘쳤다 되돌아와 선다. 끝난 뒤엔 보이지 않는 쉼(다시 재생 방지).", "root")

# ── 흔들기: 전망 = 바늘이 빙글 두 바퀴 돌다 흔들리며 멈추고, 아홉 방향으로 빛줄기가 뻗고, 고리 둘이 퍼진다 ──
def spin(pa, ca):
    cx, cy = OL_C; g = ""; t = ""
    for k, off in enumerate([0, 220]):
        g += (f'            <group android:name="g{k}" android:translateX="{cx}" android:translateY="{cy}" android:scaleX="0.3" android:scaleY="0.3">\n'
              f'                <path android:name="g{k}p" android:strokeColor="#{A(pa*0.8)}FFFFFF" android:strokeWidth="2.2" android:strokeAlpha="0" android:pathData="{circle(0,0,70)}" />\n'
              f'            </group>\n')
        t += tgt(f"g{k}", once("scaleX", 0.3, 2.6, 1300, "decelerate_cubic", off), once("scaleY", 0.3, 2.6, 1300, "decelerate_cubic", off))
        t += tgt(f"g{k}p", "<set>" + once("strokeAlpha", 0, 1, 100, "linear", off) + once("strokeAlpha", 1, 0, 1200, "linear_out_slow_in", off + 100) + "</set>")
    for k in range(9):
        off = (k % 3) * 60
        g += (f'            <group android:translateX="{cx}" android:translateY="{cy}" android:rotation="{k*40 - 90}">\n'
              f'                <group android:name="r{k}" android:translateX="40" android:scaleX="0.3">\n'
              f'                    <path android:name="r{k}p" android:fillColor="#{A(pa)}FFFFFF" android:fillAlpha="0" android:pathData="M0,-1 L36,-0.5 L36,0.5 L0,1 Z" />\n'
              f'                </group>\n'
              f'            </group>\n')
        t += tgt(f"r{k}", once("translateX", 40, 210, 900, "accelerate_quad", off), once("scaleX", 0.3, 2.0, 900, "accelerate_quad", off))
        t += tgt(f"r{k}p", "<set>" + once("fillAlpha", 0, 1, 120, "linear", off) + once("fillAlpha", 1, 0, 780, "accelerate_quad", off + 120) + "</set>")
    g += (f'            <group android:name="nd" android:translateX="{cx}" android:translateY="{cy}">\n'
          f'                <path android:fillColor="#{A(pa*0.45)}FFFFFF" android:pathData="{NEEDLE}" />\n'
          f'                <path android:fillColor="#{A(pa)}FFFFFF" android:pathData="{NEEDLE_N}" />\n'
          f'            </group>\n'
          f'            <path android:fillColor="#{A(pa)}FFFFFF" android:pathData="{circle(cx,cy,3.4)}" />\n')
    seq = [(0, 720, 1000, "decelerate_quad"), (720, 744, 220, "accelerate_decelerate"), (744, 708, 300, "accelerate_decelerate"),
           (708, 728, 260, "accelerate_decelerate"), (728, 720, 240, "accelerate_decelerate")]
    off = 0; parts = ""
    for a, b, ms, ip in seq:
        parts += once("rotation", a, b, ms, ip, off); off += ms
    t += tgt("nd", "<set>" + parts + "</set>")
    for k, (x, y) in enumerate([(40,30),(120,22),(200,40),(330,168),(150,172),(30,128),(240,154),(346,26),(96,96)]):
        g += f'            <path android:name="x{k}" android:fillColor="#{A(ca)}FFFFFF" android:fillAlpha="0" android:pathData="{circle(x,y,1.8)}" />\n'
        t += tgt(f"x{k}", oa("fillAlpha", 0, 1, 280, "reverse", "decelerate_quad", 300 + (k % 5) * 120, "1"))
    t += FADE()
    return wrap(g, t, "흔들기(전망·나침반): 바늘이 빙글 두 바퀴 돌다 흔들리며 멈추고, 아홉 방향으로 빛줄기가 뻗고, 고리 둘이 퍼진다 — 한 번만, 끝 0.6초는 전체가 옅어진다.", "root")

def write_all():
    # 밤은 밝은 카드 색이라 조금 진하게, 낮은 짙은 카드 색이라 더 옅게. 둘 다 글자 뒤에서 비치는 정도.
    open("drawable/aura.xml", "w").write(tank(0.30, 0.34, (0.025, 0.07)))
    open("drawable-night/aura.xml", "w").write(tank(0.40, 0.45, (0.03, 0.10)))
    open("drawable/orbit.xml", "w").write(orbit(0.34, 0.20, 0.45))
    open("drawable-night/orbit.xml", "w").write(orbit(0.46, 0.24, 0.65))
    open("drawable/compass.xml", "w").write(compass(0.34, 0.22, 0.42, 0.13))
    open("drawable-night/compass.xml", "w").write(compass(0.46, 0.26, 0.6, 0.17))
    open("drawable/scatter.xml", "w").write(scatter(0.45, 0.5))
    open("drawable-night/scatter.xml", "w").write(scatter(0.6, 0.65))
    open("drawable/shower.xml", "w").write(shower(0.55, 0.6))
    open("drawable-night/shower.xml", "w").write(shower(0.75, 0.8))
    open("drawable/spin.xml", "w").write(spin(0.55, 0.6))
    open("drawable-night/spin.xml", "w").write(spin(0.75, 0.8))
    for d, suf in [(-1, "n"), (1, "p")]:      # n = 다음 카드(▶), p = 이전 카드(◀)
        open(f"drawable/turn_br_{suf}.xml", "w").write(turn_water(0.5, d))
        open(f"drawable-night/turn_br_{suf}.xml", "w").write(turn_water(0.7, d))
        open(f"drawable/turn_em_{suf}.xml", "w").write(turn_orbit(0.6, d))
        open(f"drawable-night/turn_em_{suf}.xml", "w").write(turn_orbit(0.85, d))
        open(f"drawable/turn_ol_{suf}.xml", "w").write(turn_compass(0.6, d))
        open(f"drawable-night/turn_ol_{suf}.xml", "w").write(turn_compass(0.85, d))

if __name__ == "__main__":
    write_all()
