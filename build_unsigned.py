"""Assemble the WebView app with the original Android shell from List 0.3.0."""
from argparse import ArgumentParser
from pathlib import Path
import struct
import zipfile

ROOT = Path(__file__).resolve().parent
ORIGINAL_PACKAGE = 'kz.list.atlas'
PACKAGE = 'kz.list.atlas.gallery'

def update_manifest(raw, package, label, version, code):
    # This application's compiled XML contains a single UTF-16 string pool.
    data = bytearray(raw)
    off = 8
    chunk_type, header, size = struct.unpack_from('<HHI', data, off)
    count, styles, flags, start, style_start = struct.unpack_from('<5I', data, off+8)
    assert chunk_type == 1 and header == 28 and styles == 0 and not flags and not style_start
    strings = []
    offsets = struct.unpack_from('<%dI'%count, data, off+header)
    for index in offsets:
        pos = off + start + index
        length = struct.unpack_from('<H', data, pos)[0]
        strings.append(data[pos+2:pos+2+2*length].decode('utf-16le'))
    replacements = {ORIGINAL_PACKAGE:package, '.AtlasActivity':ORIGINAL_PACKAGE+'.AtlasActivity',
                    'Лист':label, '0.3.0':version}
    assert all(k in strings for k in replacements)
    strings = [replacements.get(s, s) for s in strings]
    pool, offsets = bytearray(), []
    for value in strings:
        encoded = value.encode('utf-16le')
        offsets.append(len(pool))
        pool.extend(struct.pack('<H',len(encoded)//2)+encoded+b'\0\0')
    pool.extend(b'\0'*(-len(pool)%4))
    idx = struct.pack('<%dI'%count,*offsets)
    new_size = header+len(idx)+len(pool)
    head = struct.pack('<HHI5I',1,28,new_size,count,0,0,header+len(idx),0)
    data[off:off+size] = head+idx+pool
    struct.pack_into('<I',data,4,len(data))
    pos = off+new_size
    changed = False
    while pos<len(data):
        kind, _, length = struct.unpack_from('<HHI',data,pos)
        if kind==0x102:
            attr_start,attr_size,n = struct.unpack_from('<3H',data,pos+24)
            for i in range(n):
                attr=pos+16+attr_start+i*attr_size
                if strings[struct.unpack_from('<I',data,attr+4)[0]]=='versionCode':
                    assert data[attr+15]==0x10
                    struct.pack_into('<I',data,attr+16,code)
                    changed=True
        pos+=length
    assert changed and pos==len(data)
    return bytes(data)

def update_resources(raw,package):
    out=bytearray(raw)
    idx=out.index(ORIGINAL_PACKAGE.encode('utf-16le'))
    assert struct.unpack_from('<H',out,idx-12)[0]==0x200
    encoded=package.encode('utf-16le')
    assert len(encoded)<254
    out[idx:idx+256]=encoded.ljust(256,b'\0')
    return out

def build(output,package,label,version,code):
    native=ROOT/'native'
    entries={p.relative_to(native).as_posix():p.read_bytes() for p in native.rglob('*') if p.is_file()}
    entries['AndroidManifest.xml']=update_manifest(entries['AndroidManifest.xml'],package,label,version,code)
    entries['resources.arsc']=update_resources(entries['resources.arsc'],package)
    for p in (ROOT/'assets').iterdir():
        if p.is_file(): entries['assets/'+p.name]=p.read_bytes()
    with zipfile.ZipFile(output,'w') as out:
        for name,content in sorted(entries.items()):
            info=zipfile.ZipInfo(name,(2026,11,29,0,0,0))
            if name.endswith(('.webp','.arsc')):
                start=out.fp.tell()+30+len(name.encode())
                padding=(-start)%4
                if padding:
                    pad=(-start-6)%4
                    info.extra=struct.pack('<HHH',0xd935,2+pad,4)+b'\0'*pad
            else:
                info.compress_type=zipfile.ZIP_DEFLATED
            out.writestr(info,content)
if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('output',type=Path)
    parser.add_argument('--original-package',action='store_true',help='Build for the 0.3.0 identity; sign with its original key.')
    parser.add_argument('--version',default='0.6.1')
    parser.add_argument('--version-code',type=int,default=7)
    args=parser.parse_args()
    build(args.output,ORIGINAL_PACKAGE if args.original_package else PACKAGE,'Лист' if args.original_package else 'Витатека',args.version,args.version_code)
