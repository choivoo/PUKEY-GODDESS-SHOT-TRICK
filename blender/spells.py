"""마법 70종 데이터 (10계열 × 7).

g: 시전 동작(choreo.GESTURES)   r: 피격 반응(choreo.REACTIONS)   trav: 발사 → 명중 프레임
fx: [부품, 매개변수] – fx.py 와 web/fx.js 가 같은 이름의 부품을 갖는다.   sig: [별 꼭짓점, 건너뛰기, 장식 0-3]
"""
import json
import sys

SCHOOLS = ['저주', '화염', '빙설', '뇌전', '대지', '물·바람', '빛·치유', '방어', '시공', '정신']


def S(key, name, sub, c1, c2, g, r, trav, sig, *fx):
    return dict(key=key, name=name, sub=sub, c1=c1, c2=c2, g=g, r=r, trav=trav, sig=list(sig), fx=[[f] if isinstance(f, str) else list(f) for f in fx])


RAW = [
    # ---------------------------------------------------------------- 저주
    S('tormenca', '토르멘카', '온몸을 비트는 고문 저주', '#ff1420', '#ff5a1e', 'lunge', 'writhe', 3, (9, 4, 0),
      ('c_inflow', dict(n=60)), ('c_arcs', dict(n=6)), ('d_bolt', dict(n=3)), ('i_arcs', dict(n=17, D=48)), ('i_sparks', dict(n=150, v=2.6, D=46)), ('i_sigil', dict(D=52))),
    S('necroviris', '네크로비리스', '숨을 끊는 살인 저주', '#12ff3c', '#9dff5a', 'slash', 'dieback', 5, (7, 3, 1),
      ('c_inflow', dict(n=90, R=.62, w=5.4, r=.006)), ('c_gyro', dict(n=4, R=.07)), ('d_comet', dict(r=.055)), ('d_beam', dict(r=.021, D=20)), ('i_burst', dict(n=46, R=1.0)), ('i_rings', dict(n=2, R=1.3)), ('i_arcs', dict(n=13, D=30)), ('i_ghost', dict(D=62)), ('i_wisps', dict(n=44, D=84)), ('i_sigil', dict(D=40))),
    S('maleventum', '말레벤툼', '살을 썩히는 독바람', '#a02cff', '#7dff3c', 'sweep', 'stagger', 8, (8, 3, 2),
      ('c_petal', dict(n=16)), ('d_stream', dict(n=90, cone=.42, w=1.0)), ('i_fog', dict(n=54, R=1.0, h=1.7, D=70)), ('i_wisps', dict(n=16, D=60, c=2))),
    S('sanguispina', '상구스피나', '피가시 넝쿨이 조여든다', '#e0102c', '#7a0a3c', 'rise', 'bound', 8, (6, 2, 0),
      ('c_helix', {}), ('d_ground', dict(n=20, h=.34, kind=1)), ('i_vines', dict(n=6, R=.30, turns=2.6, thorn=1, D=74)), ('i_sigil', dict(D=70))),
    S('umbracala', '움브라칼라', '그림자 손들이 끌어당긴다', '#7a3cff', '#ff2c9a', 'slam', 'terror', 10, (5, 2, 3),
      ('c_inflow', dict(n=50, c=2)), ('d_ground', dict(n=16, h=.18, kind=1)), ('i_hands', dict(n=8, R=.62, h=1.35, D=80)), ('i_fog', dict(n=30, R=1.0, h=.35, D=80)), ('i_eyes', dict(n=6, D=76))),
    S('obscurenta', '옵스쿠렌타', '시야를 삼키는 암흑구', '#5a35d6', '#c8b4ff', 'push', 'blind', 9, (4, 1, 2),
      ('c_gyro', dict(n=5, R=.08)), ('d_comet', dict(r=.10, tail=.5)), ('i_veil', dict(D=74)), ('i_fog', dict(n=26, R=.8, h=2.0, D=74))),
    S('marionusa', '마리오누사', '실에 매달린 꼭두각시', '#ff3cc8', '#ffe45a', 'eight', 'puppet', 4, (6, 1, 2),
      ('c_petal', dict(n=10, c=2)), ('d_threads', dict(D=80)), ('i_cross', dict(D=80)), ('i_sigil', dict(D=76))),
    # ---------------------------------------------------------------- 화염
    S('ignaroc', '이그나로크', '불타는 채찍 연타', '#ff5a0a', '#ffd23c', 'whip', 'stagger', 3, (8, 3, 0),
      ('c_arcs', dict(n=3)), ('d_whip', dict(r=.020)), ('i_blades', dict(n=5, D=44)), ('i_sparks', dict(n=110, v=2.4, D=44))),
    S('pyroserpen', '피로세르펜', '살아 움직이는 불뱀', '#ff3c08', '#ffb21e', 'eight', 'bound', 10, (7, 2, 1),
      ('c_helix', {}), ('d_serpent', dict(r=.040, amp=.20)), ('i_coil', dict(r=.038, R=.36, turns=3, D=70)), ('i_smoke', dict(n=16, D=66))),
    S('carbonia', '카르보니아', '하늘에서 쏟아지는 유성', '#ff6a14', '#fff0a0', 'skycall', 'crush', 12, (9, 2, 3),
      ('c_inflow', dict(n=50, R=.7)), ('d_sky', dict(n=11, kind=1)), ('i_burst', dict(n=50, R=1.3)), ('i_shock', dict(R=2.4)), ('i_smoke', dict(n=22, D=70)), ('i_sparks', dict(n=120, v=3.4, D=20))),
    S('flambelo', '플람벨로', '끝없이 뿜는 화염방사', '#ff7a10', '#ff2a00', 'push', 'repel', 6, (6, 2, 0),
      ('c_petal', dict(n=16)), ('d_stream', dict(n=170, cone=.34, w=1.7, rise=.35)), ('i_smoke', dict(n=20, D=54)), ('i_sparks', dict(n=70, v=1.8, D=40))),
    S('solaric', '솔라리크', '심장을 꿰는 태양창', '#ffc21e', '#fffbe0', 'crane', 'knockback', 3, (12, 5, 3),
      ('c_gyro', dict(n=3, R=.09)), ('c_inflow', dict(n=40)), ('d_spear', dict(L=.85, r=.030)), ('i_burst', dict(n=60, R=1.4)), ('i_rings', dict(n=3, R=1.1))),
    S('cinderaum', '신데라움', '잿더미째 터지는 폭발', '#ff4a14', '#ffaf50', 'archer', 'knockback', 9, (5, 2, 0),
      ('c_orbit', dict(n=5)), ('d_volley', dict(n=5, L=.14, spread=.5)), ('i_burst', dict(n=90, R=1.7)), ('i_shock', dict(R=2.6)), ('i_smoke', dict(n=34, D=74)), ('i_sparks', dict(n=160, v=4.0, D=8))),
    S('phoenixar', '페닉사르', '불새가 날아와 덮친다', '#ff5a1a', '#ffd76a', 'ascend', 'writhe', 12, (7, 3, 1),
      ('c_petal', dict(n=22, R=.3)), ('d_bird', dict(R=.75)), ('i_wings', dict(R=1.25, D=56)), ('i_feather', dict(n=50, D=80)), ('i_pillar', dict(R=.4, D=46))),
    # ---------------------------------------------------------------- 빙설
    S('frigoran', '프리고란', '빙결 감옥', '#4ac8ff', '#e6fbff', 'lunge', 'freeze', 5, (6, 1, 2),
      ('c_petal', dict(n=14, c=2)), ('d_beam', dict(r=.016, D=26)), ('i_crystal', dict(n=34, R=.55, h=1.25, D=80)), ('i_fall', dict(n=36, kind=1, D=80))),
    S('nivalis', '니발리스', '살을 에는 눈보라', '#9fe4ff', '#ffffff', 'sweep', 'repel', 7, (6, 2, 1),
      ('c_inflow', dict(n=60, c=2)), ('d_stream', dict(n=150, cone=.70, w=.6)), ('i_fall', dict(n=110, kind=1, D=78, wind=1.2)), ('i_vortex', dict(n=5, R=1.1, h=2.2, D=60))),
    S('cryospatha', '크리오스파타', '얼음 칼날 검무', '#37b4ff', '#d8f6ff', 'spin', 'stagger', 5, (8, 3, 0),
      ('c_orbit', dict(n=9, R=.42)), ('d_volley', dict(n=13, L=.36, spread=.95, gap=3)), ('i_blades', dict(n=7, D=46)), ('i_crystal', dict(n=14, R=.4, h=.35, D=70))),
    S('glacielo', '글라키엘로', '바닥을 달리는 빙주', '#5ad2ff', '#1e6bff', 'slam', 'knockback', 9, (6, 1, 0),
      ('c_inflow', dict(n=40)), ('d_ground', dict(n=30, h=.85, kind=0)), ('i_crystal', dict(n=24, R=.75, h=1.7, D=76)), ('i_shock', dict(R=2.0))),
    S('boreanix', '보레아닉스', '북풍의 파동', '#7af0ff', '#5a7dff', 'push', 'freeze', 8, (12, 5, 2),
      ('c_gyro', dict(n=3)), ('d_wave', dict(n=7, R=.75)), ('i_rings', dict(n=4, R=1.5)), ('i_fall', dict(n=50, kind=1, D=76))),
    S('crystaloum', '크리스탈로움', '피어나는 수정 연꽃', '#8fd8ff', '#ff9ae6', 'circle', 'float', 6, (8, 1, 1),
      ('c_petal', dict(n=20)), ('d_helix', dict(n=2, R=.12)), ('i_flower', dict(n=9, R=1.05, D=84)), ('i_orbit', dict(n=3, R=.62, D=80)), ('i_fall', dict(n=30, kind=2, D=84))),
    S('hiemarit', '히에마리트', '서리 사슬', '#66b8ff', '#cfe9ff', 'whip', 'bound', 7, (5, 2, 2),
      ('c_arcs', dict(n=3)), ('d_chain', dict(n=26, D=62)), ('i_chainwrap', dict(n=4, D=74)), ('i_crystal', dict(n=12, R=.5, h=.3, D=74))),
    # ---------------------------------------------------------------- 뇌전
    S('fulgurcan', '풀구르칸', '정수리에 꽂히는 낙뢰', '#5a9bff', '#ffffff', 'skycall', 'crush', 6, (8, 3, 0),
      ('c_arcs', dict(n=9, R=.3)), ('d_sky', dict(n=5, kind=0)), ('i_burst', dict(n=60, R=1.4)), ('i_arcs', dict(n=16, D=44)), ('i_shock', dict(R=2.8)), ('i_scorch', dict(n=11, R=1.4, D=60))),
    S('voltaira', '볼타이라', '튀어 다니는 연쇄 번개', '#3cd2ff', '#b4f0ff', 'whip', 'writhe', 3, (7, 2, 0),
      ('c_arcs', dict(n=6)), ('d_bounce', dict(n=5)), ('i_arcs', dict(n=20, D=50)), ('i_sparks', dict(n=90, v=2.8, D=40))),
    S('electragon', '일렉트라곤', '느리게 다가오는 구체 번개', '#6a7dff', '#7affff', 'push', 'vortex', 16, (6, 2, 3),
      ('c_gyro', dict(n=5, R=.08)), ('c_arcs', dict(n=6)), ('d_ball', dict(r=.17)), ('i_sphere', dict(R=.95, D=50)), ('i_arcs', dict(n=14, D=60))),
    S('tonaris', '토나리스', '귀를 찢는 천둥 파동', '#ffd83c', '#5a9bff', 'slam', 'knockback', 6, (9, 4, 2),
      ('c_arcs', dict(n=5)), ('d_wave', dict(n=5, R=1.0)), ('i_shock', dict(R=3.0)), ('i_rings', dict(n=5, R=1.9)), ('i_scorch', dict(n=9, R=1.8, D=50))),
    S('sparcion', '스파르키온', '전격 그물', '#28ffe6', '#3c8cff', 'circle', 'bound', 7, (8, 1, 2),
      ('c_gyro', dict(n=2, R=.12)), ('d_net', dict(R=.85)), ('i_net', dict(R=.85, D=70)), ('i_arcs', dict(n=8, D=66))),
    S('ceraunos', '케라우노스', '투창처럼 던지는 번개', '#ffe650', '#ffffff', 'crane', 'dieback', 3, (3, 1, 0),
      ('c_arcs', dict(n=8, R=.24)), ('d_spear', dict(L=1.2, r=.020, jag=1)), ('d_bolt', dict(n=1, D=14)), ('i_burst', dict(n=44, R=1.1)), ('i_arcs', dict(n=12, D=34)), ('i_sparks', dict(n=90, v=3.0, D=12))),
    S('magnetor', '마그네토르', '자기장 고리 압축', '#ff3c64', '#3c8cff', 'eight', 'crush', 5, (2, 1, 3),
      ('c_gyro', dict(n=4)), ('d_helix', dict(n=2, R=.16, turns=6)), ('i_magnet', dict(n=9, D=74)), ('i_orbit', dict(n=4, R=.75, D=74))),
    # ---------------------------------------------------------------- 대지
    S('terramunt', '테라문트', '땅을 가르는 바위 가시', '#ffa83c', '#8a5a2c', 'slam', 'knockback', 9, (4, 1, 0),
      ('c_orbit', dict(n=6)), ('d_ground', dict(n=30, h=.60, kind=0)), ('i_crystal', dict(n=18, R=.8, h=1.3, D=74)), ('i_shock', dict(R=2.2)), ('i_smoke', dict(n=16, D=54, c=2))),
    S('silvaria', '실바리아', '초록 덩굴 포박', '#5ae03c', '#c8ff78', 'rise', 'bound', 9, (5, 1, 1),
      ('c_helix', {}), ('d_ground', dict(n=18, h=.24, kind=1)), ('i_vines', dict(n=8, R=.28, turns=2.2, leaf=1, D=78)), ('i_flower', dict(n=5, R=.7, D=78))),
    S('floresca', '플로레스카', '꽃잎 폭풍', '#ff7ab4', '#ffe0ee', 'spin', 'vortex', 8, (5, 2, 1),
      ('c_petal', dict(n=30, R=.34)), ('d_stream', dict(n=80, cone=.55, w=1.5)), ('i_vortex', dict(n=7, R=.9, h=2.6, D=64)), ('i_fall', dict(n=90, kind=0, D=92))),
    S('radicor', '라디코르', '뿌리 감옥', '#c8823c', '#6ae05a', 'ward', 'terror', 10, (4, 1, 1),
      ('c_helix', {}), ('d_ground', dict(n=14, h=.20, kind=1)), ('i_cage', dict(n=11, R=.62, h=2.2, wob=1, D=80)), ('i_flower', dict(n=7, R=.95, D=80))),
    S('petraum', '페트라움', '떠오른 바위의 난무', '#e8b06a', '#ff7a28', 'ascend', 'stagger', 7, (6, 1, 0),
      ('c_orbit', dict(n=10, R=.55)), ('d_volley', dict(n=9, L=.16, spread=1.1, gap=4, rock=1)), ('i_rocks', dict(n=12, R=.95, D=70)), ('i_burst', dict(n=24, R=.8)), ('i_smoke', dict(n=12, D=50, c=2))),
    S('sporia', '스포리아', '환각 포자 안개', '#3cffb4', '#ffd23c', 'eight', 'dance', 9, (7, 1, 2),
      ('c_petal', dict(n=12)), ('d_stream', dict(n=60, cone=.5, w=.5)), ('i_bubble', dict(n=34, r=.045, D=86)), ('i_fog', dict(n=30, R=1.1, h=1.3, D=86)), ('i_mushroom', dict(n=9, R=.95, D=86))),
    S('arborel', '아르보렐', '세계수의 빛이 솟는다', '#8cff5a', '#ffe98a', 'skycall', 'heal', 10, (10, 3, 1),
      ('c_inflow', dict(n=60, R=.6)), ('d_ground', dict(n=12, h=.12, kind=1)), ('i_tree', dict(h=2.9, D=84)), ('i_fall', dict(n=60, kind=0, D=86))),
    # ---------------------------------------------------------------- 물·바람
    S('aquadelum', '아쿠아델룸', '솟구치는 물기둥', '#1e9bff', '#a0f0ff', 'rise', 'float', 9, (6, 1, 2),
      ('c_inflow', dict(n=60)), ('d_ground', dict(n=16, h=.22, kind=1)), ('i_geyser', dict(R=.42, h=3.0, D=74)), ('i_shock', dict(R=1.8)), ('i_bubble', dict(n=30, r=.05, D=80))),
    S('undaris', '운다리스', '밀려오는 해일', '#1478ff', '#c8f6ff', 'sweep', 'knockback', 11, (4, 1, 2),
      ('c_petal', dict(n=16)), ('d_tide', dict(w=1.3, h=1.35)), ('i_burst', dict(n=60, R=1.2)), ('i_bubble', dict(n=26, r=.04, D=60)), ('i_shock', dict(R=2.6))),
    S('ventorex', '벤토렉스', '모든 것을 감아올리는 회오리', '#b4ffe6', '#5ad2c8', 'spin', 'vortex', 9, (3, 1, 1),
      ('c_helix', {}), ('d_twister', {}), ('i_vortex', dict(n=13, R=1.0, h=3.0, D=68)), ('i_rocks', dict(n=8, R=1.0, D=64))),
    S('nebulia', '네불리아', '길을 지우는 안개 장막', '#a0b4ff', '#e6ecff', 'ward', 'blind', 8, (5, 1, 2),
      ('c_petal', dict(n=18, c=2)), ('d_wave', dict(n=5, R=.9)), ('i_fog', dict(n=80, R=1.4, h=2.1, D=80)), ('i_wisps', dict(n=16, D=76, c=2))),
    S('bullarion', '불라리온', '물방울 감옥', '#3cc8ff', '#ffb4f0', 'circle', 'float', 8, (12, 1, 2),
      ('c_gyro', dict(n=3)), ('d_bubbles', dict(n=12)), ('i_sphere', dict(R=1.02, D=80, soft=1)), ('i_bubble', dict(n=40, r=.05, D=84))),
    S('aerocan', '에어로칸', '보이지 않는 바람 칼날', '#8affc8', '#ffffff', 'sweep', 'stagger', 4, (3, 1, 0),
      ('c_petal', dict(n=10, c=2)), ('d_crescent', dict(n=6, R=.62)), ('i_blades', dict(n=9, D=48))),
    S('tempestac', '템페스타크', '폭풍의 눈을 불러낸다', '#5a78ff', '#96fff0', 'ascend', 'vortex', 10, (9, 4, 3),
      ('c_gyro', dict(n=5, R=.10)), ('c_arcs', dict(n=5)), ('d_sky', dict(n=4, kind=0)), ('i_vortex', dict(n=11, R=1.25, h=3.4, D=68)), ('i_arcs', dict(n=8, D=64)), ('i_cloud', dict(D=80)), ('i_fall', dict(n=70, kind=3, D=80))),
    # ---------------------------------------------------------------- 빛·치유
    S('lucernia', '루체르니아', '길잡이 등불 무리', '#ffe08a', '#ffffff', 'circle', 'charm', 7, (12, 1, 3),
      ('c_orbit', dict(n=7)), ('d_bubbles', dict(n=9)), ('i_lantern', dict(n=16, R=1.2, D=80)), ('i_fall', dict(n=30, kind=2, D=80))),
    S('sanabel', '사나벨', '상처를 덮는 치유의 빛', '#5affa0', '#fff2b4', 'ward', 'heal', 7, (6, 2, 1),
      ('c_petal', dict(n=18)), ('d_helix', dict(n=2, R=.10)), ('i_vines', dict(n=3, R=.42, turns=2, D=80)), ('i_plus', dict(n=16, D=80)), ('i_sigil', dict(D=80)), ('i_pillar', dict(R=.55, D=70))),
    S('aurelion', '아우렐리온', '황금 심판의 빛기둥', '#ffcc28', '#fff8d2', 'skycall', 'crush', 9, (12, 5, 3),
      ('c_inflow', dict(n=70, R=.8)), ('c_gyro', dict(n=3, R=.12)), ('i_pillar', dict(R=.62, D=66, big=1)), ('i_rings', dict(n=3, R=1.4)), ('i_sigil', dict(D=76, R=1.3)), ('i_sword', dict(D=70))),
    S('prismata', '프리즈마타', '일곱 갈래 무지개 광선', '#ff5a8c', '#5ad2ff', 'archer', 'knockback', 4, (3, 1, 3),
      ('c_gyro', dict(n=3)), ('d_prism', dict(D=36)), ('i_burst', dict(n=50, R=1.2)), ('i_rings', dict(n=4, R=1.3)), ('i_fall', dict(n=30, kind=2, D=70))),
    S('celestio', '셀레스티오', '별빛 소나기', '#9ab4ff', '#fff6c8', 'skycall', 'stagger', 9, (5, 2, 3),
      ('c_orbit', dict(n=6)), ('d_sky', dict(n=26, kind=2, D=54)), ('i_sigil', dict(D=70, R=1.4)), ('i_stars', dict(n=9, R=1.0, D=76))),
    S('seraphia', '세라피아', '등 뒤로 펼쳐지는 빛의 날개', '#fff0be', '#ffc85a', 'ascend', 'charm', 4, (8, 3, 3),
      ('c_petal', dict(n=24, R=.3)), ('i_wings', dict(R=1.75, D=60, at='c')), ('i_halo', dict(D=60, at='c')), ('i_feather', dict(n=60, D=80, at='c')), ('d_wave', dict(n=4, R=.8))),
    S('halorium', '할로리움', '부정을 씻는 정화의 고리', '#fff5d2', '#8cd2ff', 'push', 'heal', 7, (10, 3, 2),
      ('c_gyro', dict(n=4)), ('d_wave', dict(n=6, R=.55)), ('i_orbit', dict(n=6, R=.55, D=78, rise=1)), ('i_pillar', dict(R=.4, D=64)), ('i_wisps', dict(n=12, D=60, c=2))),
    # ---------------------------------------------------------------- 방어
    S('aegista', '아이기스타', '육각 광자 방패', '#3cb4ff', '#d2f0ff', 'ward', 'repel', 6, (6, 1, 2),
      ('c_petal', dict(n=10)), ('i_hex', dict(R=1.05, D=66)), ('i_deflect', dict(n=7, D=54)), ('i_shock', dict(R=1.6, at='c'))),
    S('scutora', '스쿠토라', '반구 결계', '#5affc8', '#3c78ff', 'slam', 'repel', 5, (8, 1, 2),
      ('c_inflow', dict(n=40)), ('i_dome', dict(R=1.35, D=70, at='c')), ('i_shock', dict(R=2.6, at='c')), ('i_sigil', dict(D=70, R=1.3, at='c'))),
    S('mirorex', '미로렉스', '되돌려주는 거울', '#c8d2ff', '#ff78dc', 'ward', 'stagger', 10, (4, 1, 3),
      ('c_petal', dict(n=12, c=2)), ('i_mirror', dict(D=66)), ('i_deflect', dict(n=9, D=60, back=1))),
    S('bastiona', '바스티오나', '룬이 새겨진 성벽', '#ffb43c', '#ffecb4', 'slam', 'repel', 7, (4, 1, 0),
      ('c_orbit', dict(n=4)), ('i_wall', dict(n=5, D=70)), ('i_shock', dict(R=2.0, at='c')), ('i_smoke', dict(n=10, D=40, c=2, at='c'))),
    S('repulga', '레풀가', '사방으로 밀쳐내는 충격', '#ff8c5a', '#fff0dc', 'spin', 'knockback', 3, (12, 5, 0),
      ('c_petal', dict(n=16)), ('i_shock', dict(R=4.2, at='c', n=4)), ('i_rings', dict(n=5, R=2.6, at='c')), ('i_burst', dict(n=70, R=2.2, at='c'))),
    S('antimago', '안티마고', '마법을 풀어 헤치는 해제', '#dcdcff', '#6a6aff', 'sweep', 'stop', 5, (6, 1, 2),
      ('c_gyro', dict(n=3)), ('d_crescent', dict(n=2, R=1.0)), ('i_shatter', dict(n=46, R=1.0, D=70)), ('i_sigil', dict(D=30, R=1.1)), ('i_glyph', dict(n=18, D=70))),
    S('custodia', '쿠스토디아', '하늘고래 수호령을 부른다', '#64ffdc', '#fff0a0', 'ascend', 'terror', 14, (7, 2, 1),
      ('c_orbit', dict(n=7)), ('i_whale', dict(D=74)), ('i_orbit', dict(n=3, R=.8, D=70, at='c')), ('i_wisps', dict(n=18, D=70, at='c'))),
    # ---------------------------------------------------------------- 시공
    S('graviona', '그라비오나', '짓누르는 중력', '#b43cff', '#ff8cf0', 'slam', 'crush', 5, (8, 3, 3),
      ('c_inflow', dict(n=60, c=2)), ('i_press', dict(n=46, R=.9, D=72)), ('i_rings', dict(n=5, R=1.3, down=1)), ('i_scorch', dict(n=13, R=1.5, D=72))),
    S('flotaria', '플로타리아', '무게를 지우는 부유', '#a0c8ff', '#ffd2f5', 'rise', 'float', 6, (6, 1, 1),
      ('c_petal', dict(n=14)), ('d_helix', dict(n=3, R=.14)), ('i_orbit', dict(n=3, R=.6, D=86, rise=1)), ('i_rocks', dict(n=9, R=.9, D=86)), ('i_feather', dict(n=24, D=86, up=1))),
    S('chronosta', '크로노스타', '시간을 멈춘다', '#ffd25a', '#8cf0ff', 'circle', 'stop', 5, (12, 1, 3),
      ('c_gyro', dict(n=4, R=.10)), ('d_wave', dict(n=3, R=.6)), ('i_clock', dict(R=1.15, D=84)), ('i_dust', dict(n=70, R=1.2, D=66)), ('i_gears', dict(D=80))),
    S('voidra', '보이드라', '빛마저 삼키는 블랙홀', '#ff7a28', '#7a3cff', 'push', 'vortex', 13, (9, 2, 3),
      ('c_inflow', dict(n=90, R=.8, w=6)), ('d_comet', dict(r=.07, tail=.4)), ('i_hole', dict(R=.42, D=62)), ('i_shock', dict(R=1.8))),
    S('portacion', '포르타시온', '차원문을 연다', '#3cffc8', '#7a5aff', 'circle', 'float', 6, (9, 4, 3),
      ('c_gyro', dict(n=3)), ('d_spark_path', dict(n=40)), ('i_portal', dict(R=1.12, D=84)), ('i_inrush', dict(n=60, D=78))),
    S('temporsar', '템포르사르', '되감기는 잔상', '#5ae6ff', '#ffb43c', 'eight', 'stagger', 4, (12, 5, 3),
      ('c_orbit', dict(n=12, R=.24)), ('d_helix', dict(n=2, R=.14, turns=7)), ('i_echo', dict(n=5, D=76)), ('i_clock', dict(R=.85, D=76, back=1))),
    S('astroga', '아스트로가', '별자리 사슬', '#8ca0ff', '#fff0b4', 'archer', 'bound', 5, (7, 3, 3),
      ('c_orbit', dict(n=5)), ('d_volley', dict(n=7, L=.12, spread=.9, gap=2)), ('i_stars', dict(n=15, R=.72, D=80, bind=1)), ('i_orbit', dict(n=2, R=.8, D=78))),
    # ---------------------------------------------------------------- 정신
    S('somnifera', '솜니페라', '깊은 잠으로 이끈다', '#8c78ff', '#ffe6b4', 'eight', 'sleep', 8, (5, 1, 1),
      ('c_petal', dict(n=14)), ('d_stream', dict(n=50, cone=.35, w=.5)), ('i_zzz', dict(n=9, D=98)), ('i_dust', dict(n=50, R=.9, D=98, up=1)), ('i_moon', dict(D=96))),
    S('hipnora', '히프노라', '최면 나선', '#ff50b4', '#50f0ff', 'circle', 'dance', 6, (2, 1, 1),
      ('c_gyro', dict(n=2, R=.12)), ('d_wave', dict(n=5, R=.45)), ('i_hypno', dict(R=.95, D=84)), ('i_eyes', dict(n=2, D=80))),
    S('pavoria', '파보리아', '눈앞에 펼쳐지는 공포', '#ff3c3c', '#8c28c8', 'ascend', 'terror', 7, (5, 2, 0),
      ('c_inflow', dict(n=60, c=2)), ('d_stream', dict(n=70, cone=.6, w=1.2)), ('i_eyes', dict(n=13, D=80)), ('i_maw', dict(R=1.05, D=76)), ('i_fog', dict(n=30, R=1.2, h=.5, D=80))),
    S('cordiel', '코르디엘', '마음을 흔드는 매혹', '#ff5096', '#ffd2e6', 'crane', 'charm', 7, (5, 1, 1),
      ('c_petal', dict(n=18)), ('d_hearts', dict(n=5)), ('i_hearts', dict(n=16, D=78)), ('i_orbit', dict(n=2, R=.6, D=76)), ('i_fall', dict(n=34, kind=0, D=78))),
    S('minimar', '미니마르', '손바닥만 하게 축소', '#c8ff3c', '#ff5adc', 'archer', 'shrink', 5, (3, 1, 2),
      ('c_gyro', dict(n=3)), ('d_helix', dict(n=3, R=.10, turns=8)), ('i_squeeze', dict(n=8, D=40)), ('i_smoke', dict(n=16, D=40)), ('i_sigil', dict(D=74, R=.8))),
    S('rhythmbata', '리듬바타', '멈출 수 없는 춤', '#ffb428', '#ff3cb4', 'spin', 'dance', 5, (8, 1, 2),
      ('c_orbit', dict(n=8)), ('d_notes', dict(n=8)), ('i_beats', dict(R=1.5, D=84)), ('i_notes', dict(n=13, D=84)), ('i_spot', dict(D=84))),
    S('omegarion', '오메가리온', '모든 원소를 묶은 궁극기', '#ff4060', '#40c8ff', 'ascend', 'dieback', 6, (12, 5, 3),
      ('c_inflow', dict(n=110, R=.9, w=6)), ('c_gyro', dict(n=6, R=.12)), ('c_arcs', dict(n=8, R=.3)), ('d_beam', dict(r=.045, D=40, R=.13, rib=6)), ('d_prism', dict(D=38)), ('d_bolt', dict(n=3)), ('i_burst', dict(n=110, R=2.2)), ('i_shock', dict(R=3.6, n=4)),
       ('i_pillar', dict(R=.7, D=50, big=1)), ('i_crystal', dict(n=20, R=.9, h=.9, D=90)), ('i_vortex', dict(n=6, R=1.4, h=3.2, D=56)), ('i_sigil', dict(D=80, R=1.7)), ('i_sparks', dict(n=160, v=4, D=20))),
]
SPELLS = [{**s, 'id': i + 1, 'school': SCHOOLS[i // 7]} for i, s in enumerate(RAW)]
BY_KEY = {s['key']: s for s in SPELLS}
assert len(SPELLS) == 70 and len(BY_KEY) == 70 and len({s['name'] for s in SPELLS}) == 70


def rgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


if __name__ == '__main__':
    json.dump(SPELLS, open(sys.argv[1], 'w'), ensure_ascii=False, indent=0) if len(sys.argv) > 1 else print(len(SPELLS), sorted({f[0] for s in SPELLS for f in s['fx']}))
