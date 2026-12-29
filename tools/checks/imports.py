# every name a module exports, used elsewhere without being imported (or imported and unused)
import re,glob,os,sys
D=(sys.argv[1] if len(sys.argv)>1 else '.')+'/site/play/js/'; ex={}
src={os.path.basename(f):open(f).read() for f in glob.glob(D+'*.js')}
for f,s in src.items():
    for n in re.findall(r'^export (?:async )?(?:const|let|function|class) (\$|\w+)',s,re.M): ex[n]=f
bad=0
for f,s in src.items():
    imp=set(x.strip() for m in re.findall(r'^import \{([^}]*)\}',s,re.M) for x in m.split(','))
    body=re.sub(r'^import .*$','',s,flags=re.M); body=re.sub(r"'(?:\\.|[^'\\\n])*'",'',body); body=re.sub(r'/\*.*?\*/','',body,flags=re.S); body=re.sub(r'//.*','',body); body=re.sub(r'`[^`]*`',lambda m:' '.join(re.findall(r'\$\{[^}]*\}',m[0])),body)
    for n,o in ex.items():
        used=re.search((r'(?<![\w.$])\$\(' if n=='$' else r'(?<![\w.$])'+n+r'\b(?!\s*:)'),body)
        if n in imp or not used:
            if n in imp and not used: print('unused',f,n)
            continue
        own=o==f or n in ('get','fmt') and f in ('gl.js','audio.js','engine.js') or n=='G' and re.search(r'\(G[,)]',s) or re.search(r'(?:const|let|function|class)\s+(?:[^;\n]*[,\s])?'+re.escape(n)+r'\b\s*[=(]',body)
        own=own or re.search(r'\((?:[^()]*[,{\s])?'+re.escape(n)+r'(?:\s*[,}=][^()]*)?\)\s*(?:=>|\{)',body) or re.search(r'(?:^\s+|[{;,]\s*)'+re.escape(n)+r'\([^()]*\)\s*\{',body,re.M) or re.search(r'(?:const|let)\s+[\[{][^=;\n]*\b'+re.escape(n)+r'\b',body) # a parameter, a method or an unpacked name
        if (f,n) in (('music.js','ending'),('postcard.js','Ark')): continue # words in a pattern and in a sentence
        if not own: print('MISSING',f,n); bad=1
print('imports ok' if not bad else 'imports broken'); sys.exit(bad)
