import flask
from flask import request, jsonify
from ultralytics import YOLO
import cv2
import numpy as np
import base64
from flask_cors import CORS

app = flask.Flask(__name__)
CORS(app)
model = YOLO('yolov8n.pt')

@app.route('/detect', methods=['POST'])
def detect():
    data = request.json
    if 'image' not in data:
        return jsonify({'error': 'No image'}), 400
    
    img_data = data['image']
    if ',' in img_data:
        img_data = img_data.split(',')[1]
        
    nparr = np.frombuffer(base64.b64decode(img_data), np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    results = model(img)
    
    boxes = []
    for r in results:
        for box in r.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            cls = r.names[int(box.cls[0])]
            conf = float(box.conf[0])
            boxes.append({"class": cls, "confidence": round(conf, 2), "bbox": [int(x1), int(y1), int(x2), int(y2)]})
            
    res_plotted = results[0].plot()
    _, buffer = cv2.imencode('.jpg', res_plotted)
    img_base64 = "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')
    
    return jsonify({'detections': boxes, 'processed_image': img_base64})

if __name__ == '__main__':
    app.run(port=5001)
