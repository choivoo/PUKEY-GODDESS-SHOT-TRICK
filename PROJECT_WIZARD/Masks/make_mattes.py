"""Person mattes with Robust Video Matting (rvm_mobilenetv3_fp32.onnx, download from the RVM GitHub releases to Masks/rvm.onnx). Run from project root: python Masks/make_mattes.py P03 P04 ..."""
import cv2,numpy as np,onnxruntime as ort,sys,subprocess
so=ort.SessionOptions(); so.intra_op_num_threads=1
for c in sys.argv[1:]:
    s=ort.InferenceSession("Masks/rvm.onnx",so,providers=["CPUExecutionProvider"])
    cap=cv2.VideoCapture(f"Analysis/norm/{c}.mp4"); r=[np.zeros((1,1,1,1),np.float32)]*4
    p=subprocess.Popen(f"ffmpeg -v error -y -f rawvideo -pix_fmt gray -s 720x1280 -r 30 -i - -c:v ffv1 Masks/{c}.mkv".split(),stdin=subprocess.PIPE)
    first=True
    while True:
        ok,f=cap.read()
        if not ok:break
        f=cv2.resize(f,(720,1280),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32).transpose(2,0,1)[None]/255
        for _ in range(4 if first else 1):
            o=s.run(None,{"src":f,"r1i":r[0],"r2i":r[1],"r3i":r[2],"r4i":r[3],"downsample_ratio":np.array([.4],np.float32)}); r=o[2:]
        first=False
        p.stdin.write((o[1][0,0]*255).astype(np.uint8).tobytes())
    p.stdin.close();p.wait();print(c,flush=True)
