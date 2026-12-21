import os,sys,socket,time,subprocess as sp
from pathlib import Path
from dotenv import load_dotenv
root=Path(__file__).resolve().parent
os.chdir(root)
load_dotenv(root/'.env')
pg=Path('runtime/node_modules/@embedded-postgres/windows-x64/native/bin')
redis=next(Path('runtime/redis').rglob('redis-server.exe'))
private=Path('private')
private.mkdir(exist_ok=True)
def listening(port):
    with socket.socket() as s:return not s.connect_ex(('127.0.0.1',port))
def wait(port):
    for _ in range(100):
        if listening(port):return
        time.sleep(.2)
    raise RuntimeError(port)
def start(name,args):
    with open(private/(name+'.log'),'ab') as log:
        p=sp.Popen(list(map(str,args)),creationflags=sp.CREATE_NO_WINDOW,stderr=log,stdout=log,stdin=sp.DEVNULL)
    (private/(name+'.pid')).write_text(str(p.pid))
def infra():
    if not listening(15436):
        if not Path('private/pg/PG_VERSION').exists():
            pw=private/'init.pass'
            pw.write_text(os.environ['POSTGRES_PASSWORD']+'\n')
            try:sp.run([pg/'initdb.exe','-D','private/pg','-U','radar','-A','scram-sha-256','--encoding=UTF8','--locale=C','--pwfile=private/init.pass'],check=True)
            finally:pw.unlink(missing_ok=True)
        start('postgres',[pg/'postgres.exe','-D','private/pg','-h','127.0.0.1','-p','15436','-c','shared_buffers=32MB'])
        wait(15436)
    import psycopg
    with psycopg.connect(host='127.0.0.1',port=15436,user='radar',password=os.environ['POSTGRES_PASSWORD'],dbname='postgres',autocommit=True) as conn:
        if not conn.execute("SELECT 1 FROM pg_database WHERE datname='radar'").fetchone():conn.execute('CREATE DATABASE radar')
    if not listening(16381):
        (private/'redis.conf').write_text('bind 127.0.0.1\nport 16381\ndir private\nappendonly yes\nrequirepass '+os.environ['REDIS_PASSWORD']+'\n')
        start('redis',[redis,'private/redis.conf'])
        wait(16381)
    from redis import Redis
    assert Redis(port=16381,password=os.environ['REDIS_PASSWORD']).ping()
    print('PostgreSQL + Redis OK')
if __name__=='__main__':infra()

