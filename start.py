import os,sys,time
from pathlib import Path
from infra import infra,start,listening,wait,private
import psutil
infra()
def launch(name,args):
    pid=private/(name+'.pid')
    if pid.exists():
        try:
            p=psutil.Process(int(pid.read_text()))
            if Path(p.cwd())==Path.cwd() and args[-1] in p.cmdline():return
        except psutil.Error:pass
    start(name,[sys.executable,*args])
if not listening(8876):
    start('api',[sys.executable,'-m','uvicorn','backend.asgi:application','--host','127.0.0.1','--port','8876','--no-access-log'])
launch('worker',['-m','celery','-A','backend','worker','-P','solo','-l','INFO','-n','radar@%h'])
launch('beat',['-m','celery','-A','backend','beat','-l','INFO','-s','private/beatdb'])
wait(8876)

