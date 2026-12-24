"""Public HTTPS image import. Never forward Home Assistant credentials."""
import base64
import http.client
import io
import ipaddress
import re
import socket
import ssl
import threading
import time
from urllib.parse import urlsplit, urljoin
from PIL import Image, ImageOps

LIMIT = 5 * 1024 * 1024
slot = threading.BoundedSemaphore(1)


class PhotoError(ValueError):
    def __init__(self,code):
        super().__init__('Image inaccessible ou refusée ('+code+').')
        self.code = code

def download(url, redirects=3):
    if not isinstance(url, str) or len(url)>2048 or not re.fullmatch(r'https://[!-~]+', url):
        raise ValueError()
    parts = urlsplit(url)
    host = parts.hostname
    if not host or parts.netloc.lower()!=host or not re.fullmatch('[a-z0-9.-]+',host):
        raise ValueError()
    # Resolve once, connect to the validated numeric IPv4 address, retain TLS SNI.
    addresses = socket.getaddrinfo(host,443,socket.AF_INET,socket.SOCK_STREAM)
    for result in addresses:
        ip = ipaddress.ip_address(result[4][0])
        if not ip.is_global or ip.is_multicast or ip.is_reserved:
            raise ValueError()
    if not addresses:
        raise ValueError()
    end = time.monotonic()+12
    with socket.create_connection(addresses[0][4],timeout=5) as raw:
        with ssl.create_default_context().wrap_socket(raw,server_hostname=host) as sock:
            conn = http.client.HTTPSConnection(host,timeout=5)
            conn.sock = sock
            try:
                target = parts.path or '/'
                if parts.query:
                    target += '?'+parts.query
                conn.request('GET',target,headers={'User-Agent':'Cave-Cuisine/1.6','Accept':'image/jpeg,image/png,image/webp'})
                with conn.getresponse() as res:
                    if res.status in (301,302,303,307,308):
                        location = res.getheader('Location')
                        if not redirects or not location:
                            raise PhotoError('redirect')
                        return download(urljoin(url,location),redirects-1)
                    if res.status!=200:
                        raise PhotoError('HTTP-'+str(res.status))
                    # Validate actual bytes with the restricted Pillow decoders below.
                    if int(res.getheader('Content-Length','0'))>LIMIT:
                        raise ValueError()
                    data = bytearray()
                    while len(data)<=LIMIT:
                        if time.monotonic()>end:
                            raise TimeoutError()
                        block = res.read1(65536)
                        if not block:
                            return data
                        data.extend(block)
                    raise ValueError()
            finally:
                conn.close()


def thumbnail(data):
    if bytes(data[:128]).lstrip().lower().startswith((b'<!doctype html',b'<html')):
        raise PhotoError('html')
    with Image.open(io.BytesIO(data),formats=['JPEG','PNG','WEBP']) as img:
        if img.width*img.height>12000000 or getattr(img,'is_animated',False):
            raise ValueError()
        img.thumbnail((900,900))
        img = ImageOps.exif_transpose(img).convert('RGBA')
        clean = Image.new('RGB',img.size,'white')
        clean.paste(img,mask=img.getchannel('A'))
        buf = io.BytesIO()
        clean.save(buf,'JPEG',quality=84)
        return 'data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()


def preview(url):
    if not slot.acquire(blocking=False):
        raise ValueError('Téléchargement en cours. Réessaie dans un instant.')
    try:
        return thumbnail(download(url))
    except PhotoError:
        raise
    except (OSError,ValueError,OverflowError,http.client.HTTPException,Image.DecompressionBombError,SyntaxError) as exc:
        raise PhotoError(type(exc).__name__) from None
    finally:
        slot.release()
