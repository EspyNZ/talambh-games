"""Builds the reading pages from the Markdown next to them. Run: python3 world/build.py"""
import html, os, re
H = os.path.dirname(os.path.abspath(__file__))

def inl(s):
    s = html.escape(s, quote=False).replace("'", '’')
    s = re.sub(r'(^|[\s(\[*])"', r'\1“', s).replace('"', '”')
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    return re.sub(r'\*(.+?)\*', r'<i>\1</i>', s)

def slug(s):
    return re.sub('[^a-z0-9]+', '-', s.lower().replace('á', 'a').replace('é', 'e')).strip('-')

def page(folder, src, title, over, sub, desc, subs_in_nav):
    md = open(f'{H}/{folder}/{src}', encoding='utf8').read().strip()
    out, toc, leaf = [], [], False
    # the first two blocks are the title and subtitle, which the cover replaces
    for b in md.split('\n\n')[2:]:
        b = b.strip()
        if not b: continue
        if b.startswith('# ') or (b.startswith('## ') and (not leaf or not subs_in_nav)):
            t = b.lstrip('# ')
            if leaf: out.append('</section>')
            leaf = True; toc.append((1, slug(t), t))
            out.append(f'<section class="leaf"><h2 id="{slug(t)}">{inl(t)}</h2>')
            continue
        if not leaf: out.append('<section class="leaf">'); leaf = True
        if b.startswith('## '):
            t = b[3:]; toc.append((2, slug(t), t)); out.append(f'<h3 id="{slug(t)}">{inl(t)}</h3>')
        elif b.startswith('### '): out.append(f'<h4>{inl(b[4:])}</h4>')
        elif b.startswith('> '): out.append('<blockquote>' + inl(re.sub(r'(?m)^> ?', '', b).replace('\n', ' ')) + '</blockquote>')
        elif b.startswith('*"'): out.append('<blockquote>' + '<br>'.join(inl(x) for x in b.split('\n')) + '</blockquote>')
        elif b.startswith('- '): out.append('<ul>' + ''.join(f'<li>{inl(x.replace(chr(10), " "))}</li>' for x in re.split(r'\n- ', b[2:])) + '</ul>')
        else: out.append('<p>' + '<br>'.join(inl(x) for x in re.split(r'\n(?=\*\*|\*[^*])', b)).replace('\n', ' ') + '</p>')
    out.append('</section>')
    nav = ''.join(f'<a class="p" href="#{i}">{inl(t)}</a>' if l == 1 else f'<a href="#{i}">{inl(t)}</a>' for l, i, t in toc)
    nl = '\n'
    open(f'{H}/{folder}/index.html', 'w', encoding='utf8').write(f'''<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap">
<link rel="stylesheet" href="../book.css"></head><body>
<header class="leaf cover" id="contents"><p class="home"><a href="../../">The World of Talambh</a></p><h1><span>{over}</span>Talambh</h1><p class="sub">{sub}</p><p class="draft">This is a draft, and will change.</p><nav>{nav}</nav></header>
{nl.join(out)}
<a class="up" href="#contents">Contents</a>
</body></html>
''')

page('bible', 'world-bible.md', 'The World Bible of Talambh', 'The World Bible of',
     'A history of the world from its making to the present day, and an account of the peoples who live in it',
     'The history of the fantasy world of Talambh, and the peoples who live in it.', True)
page('armies', 'armies.md', 'The Armies of Talambh', 'The Armies of',
     'Who fights, and how, in the year 645', 'The armies of the fantasy world of Talambh and the people in them.', False)
