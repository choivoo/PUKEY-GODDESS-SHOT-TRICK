"""blender/fx.py 의 SHARED 구간 → web/fx.js.   python tools/py2js.py blender/fx.py web/fx.js"""
import ast
import sys

MATH = {'sin': 'Math.sin', 'cos': 'Math.cos', 'sqrt': 'Math.sqrt', 'exp': 'Math.exp', 'floor': 'Math.floor', 'abs': 'Math.abs',
        'min': 'Math.min', 'max': 'Math.max', 'pi': 'Math.PI', 'atan2': 'Math.atan2'}
BIN = {ast.Add: '+', ast.Sub: '-', ast.Mult: '*', ast.Div: '/', ast.Mod: '%'}
CMP = {ast.Lt: '<', ast.LtE: '<=', ast.Gt: '>', ast.GtE: '>=', ast.Eq: '===', ast.NotEq: '!=='}


def E(n):
    t = type(n)
    if t is ast.Constant:
        return repr(n.value) if not isinstance(n.value, bool) else str(n.value).lower()
    if t is ast.Name:
        return MATH.get(n.id, n.id)
    if t is ast.BinOp:
        if isinstance(n.op, ast.Pow):
            return f'Math.pow({E(n.left)}, {E(n.right)})'
        return f'({E(n.left)} {BIN[type(n.op)]} {E(n.right)})'
    if t is ast.UnaryOp:
        return {ast.USub: '-', ast.Not: '!'}[type(n.op)] + f'({E(n.operand)})'
    if t is ast.Compare:
        assert len(n.ops) == 1, 'chained compare'
        return f'({E(n.left)} {CMP[type(n.ops[0])]} {E(n.comparators[0])})'
    if t is ast.BoolOp:
        return '(' + (' && ' if isinstance(n.op, ast.And) else ' || ').join(map(E, n.values)) + ')'
    if t is ast.IfExp:
        return f'({E(n.test)} ? {E(n.body)} : {E(n.orelse)})'
    if t is ast.List:
        return '[' + ', '.join(map(E, n.elts)) + ']'
    if t is ast.Subscript:
        if isinstance(n.slice, ast.UnaryOp):
            raise SyntaxError('negative index')
        return f'{E(n.value)}[{E(n.slice)}]'
    if t is ast.Attribute:
        return f'{E(n.value)}.{n.attr}'
    if t is ast.Lambda:
        b = E(n.body)
        return f"(({', '.join(a.arg for a in n.args.args)}) => {b})"
    if t is ast.ListComp:
        g = n.generators[0]
        assert not g.ifs and g.iter.func.id == 'range' and len(g.iter.args) == 1
        return f'Array.from({{length: {E(g.iter.args[0])}}}, (_, {g.target.id}) => {E(n.elt)})'
    if t is ast.Call:
        assert not n.keywords, ast.dump(n)
        a = ', '.join(map(E, n.args))
        if isinstance(n.func, ast.Name) and n.func.id == 'len':
            return f'{a}.length'
        if isinstance(n.func, ast.Name) and n.func.id == 'Rng':
            return f'new Rng({a})'
        if isinstance(n.func, ast.Attribute) and n.func.attr == 'append':
            return f'{E(n.func.value)}.push({a})'
        return f'{E(n.func)}({a})'
    raise SyntaxError(ast.dump(n))


def body(b, ind, out, declared):
    p = '  ' * ind
    for s in b:
        t = type(s)
        if t is ast.Expr:
            if not isinstance(s.value, ast.Constant):
                out.append(f'{p}{E(s.value)};')
        elif t is ast.Assign:
            tg = s.targets[0]
            assert len(s.targets) == 1 and not isinstance(tg, ast.Tuple), ast.dump(tg)
            if isinstance(tg, ast.Name) and tg.id not in declared:
                declared.add(tg.id)
                out.append(f'{p}let {tg.id} = {E(s.value)};')
            else:
                out.append(f'{p}{E(tg)} = {E(s.value)};')
        elif t is ast.AugAssign:
            out.append(f'{p}{E(s.target)} {BIN[type(s.op)]}= {E(s.value)};')
        elif t is ast.If:
            pre = sorted(({x.id for q in ast.walk(s) if isinstance(q, ast.Assign) for x in q.targets if isinstance(x, ast.Name)}) - declared)
            if pre:
                out.append(f'{p}let {", ".join(pre)};')
                declared |= set(pre)
            out.append(f'{p}if ({E(s.test)}) {{')
            body(s.body, ind + 1, out, declared)
            if s.orelse:
                out.append(f'{p}}} else {{')
                body(s.orelse, ind + 1, out, declared)
            out.append(f'{p}}}')
        elif t is ast.For:
            a = [E(x) for x in s.iter.args]
            lo, hi = (0, a[0]) if len(a) == 1 else a
            v = s.target.id
            out.append(f'{p}for (let {v} = {lo}; {v} < {hi}; {v}++) {{')
            body(s.body, ind + 1, out, set(declared) | {v})     # 블록 스코프
            out.append(f'{p}}}')
        elif t is ast.Return:
            out.append(f'{p}return {E(s.value) if s.value else ""};')
        elif t is ast.Continue:
            out.append(f'{p}continue;')
        else:
            raise SyntaxError(ast.dump(s))


def main(src, dst):
    text = open(src, encoding='utf8').read().split('\n### SHARED\n')[1].split('\n### END')[0]
    out = ['// 자동 생성 파일 – 직접 고치지 말고 blender/fx.py 를 고친 뒤 `python tools/py2js.py blender/fx.py web/fx.js` 를 실행하세요.', "import { Rng, hash1, mod } from './rng.js';", '']
    names = []
    for s in ast.parse(text).body:
        if isinstance(s, ast.FunctionDef):
            a, d = [x.arg for x in s.args.args], [E(x) for x in s.args.defaults]
            k = len(a) - len(d)
            if s.name[:2] in ('c_', 'd_', 'i_'):
                names.append(s.name)
                sig = ', '.join(a[:k]) + (', { ' + ', '.join(f'{x} = {y}' for x, y in zip(a[k:], d)) + ' } = {}' if d else '')
            else:
                sig = ', '.join(a[:k] + [f'{x} = {y}' for x, y in zip(a[k:], d)])
            out.append(f'function {s.name}({sig}) {{')
            body(s.body, 1, out, set(a))
            out.append('}\n')
        elif isinstance(s, ast.Assign):
            out.append(f'const {s.targets[0].id} = {E(s.value)};\n')
    out.append(f'export const FX = {{ {", ".join(names)} }};\nexport {{ common, sigil }};')
    open(dst, 'w', encoding='utf8').write('\n'.join(out) + '\n')
    print(len(names), 'effects →', dst)


if __name__ == '__main__':
    main(*sys.argv[1:3])
