import os,sys,webbrowser,secrets,time,subprocess,urllib.request
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
def main():
    host='http://127.0.0.1:8876/'
    subprocess.run([sys.executable,'start.py'],check=True,creationflags=subprocess.CREATE_NO_WINDOW)
    from dotenv import load_dotenv
    from redis import Redis
    load_dotenv('.env')
    key=secrets.token_urlsafe(32)
    with urllib.request.urlopen(host,timeout=5) as resp:
        assert '商机雷达' in resp.read().decode()
    Redis(port=16381,db=2,password=os.environ['REDIS_PASSWORD']).setex('desk:launch:'+key,60,'1')
    webbrowser.open(host+'#launch='+key)
if __name__=='__main__':
    try:main()
    except Exception:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None,'商机雷达启动失败，请查看 private 下的服务日志。','商机雷达',16)


