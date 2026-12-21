"""Restart only Radar-V3 processes started by start.py. Keep data services up."""
from infra import private,root
import psutil,sys
for name in sys.argv[1:]:
    marker={'api':'backend.asgi:application','worker':'radar@%h','beat':'private/beatdb'}[name]
    pid=private/(name+'.pid')
    if not pid.exists():continue
    try:
        p=psutil.Process(int(pid.read_text()))
        if str(root)!=p.cwd() or marker not in p.cmdline():raise RuntimeError('Unexpected pid')
        children=p.children(recursive=True)
        for proc in reversed(children):
            if marker in proc.cmdline() and proc.cwd()==str(root):proc.terminate()
        if p.is_running():p.terminate()
        psutil.wait_procs([p,*children],timeout=4)
    except psutil.NoSuchProcess:pass
    pid.unlink()
import start

