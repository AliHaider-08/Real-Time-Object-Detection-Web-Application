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
    confidence_thresh = float(data.get('confidence', 0.25))
    cv_mode = data.get('cv_mode', 'standard')

    if ',' in img_data:
        img_data = img_data.split(',')[1]
        
    nparr = np.frombuffer(base64.b64decode(img_data), np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    # Track inference time
    import time
    start_time = time.time()
    
    if cv_mode == 'tracking':
        results = model.track(img, persist=True, conf=confidence_thresh)
    else:
        results = model(img, conf=confidence_thresh)
    
    inference_time = round((time.time() - start_time) * 1000, 2)
    
    boxes = []
    for r in results:
        for box in r.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            cls = r.names[int(box.cls[0])]
            obj_id = int(box.id[0]) if box.is_track else None
            boxes.append({
                "class": cls, 
                "confidence": round(conf, 2), 
                "bbox": [int(x1), int(y1), int(x2), int(y2)],
                "id": obj_id
            })
            
    # Apply Advanced Computer Vision Filters
    final_img = img.copy()
    
    if cv_mode == 'blur_bg':
        # Blur the entire background
        final_img = cv2.GaussianBlur(img, (51, 51), 0)
        # Restore sharp focus to detected objects
        for r in results:
            for box in r.boxes:
                x1, y1, x2, y2 = [int(v) for v in box.xyxy[0]]
                final_img[y1:y2, x1:x2] = img[y1:y2, x1:x2]
        # Plot boxes on the selectively blurred image
        final_img = results[0].plot(img=final_img)
        
    elif cv_mode == 'edges':
        # Apply Canny Edge Detection
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        edges = cv2.Canny(gray, 100, 200)
        final_img = cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
        # Plot boxes on top of the edge map
        final_img = results[0].plot(img=final_img)
        
    else:
        # Standard Plotting
        final_img = results[0].plot()

    _, buffer = cv2.imencode('.jpg', final_img)
    img_base64 = "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')
    
    return jsonify({'detections': boxes, 'processed_image': img_base64, 'inference_ms': inference_time})

if __name__ == '__main__':
    app.run(port=5001)
