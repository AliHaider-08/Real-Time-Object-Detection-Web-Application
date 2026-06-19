import flask
from flask import request, jsonify
from ultralytics import YOLO
import cv2
import numpy as np
import base64
from flask_cors import CORS
import time

app = flask.Flask(__name__)
CORS(app)

# Load YOLO model globally
model = YOLO('yolov8n.pt')

# Initialize Haar Cascade for Face Detection
face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')

@app.route('/detect', methods=['POST'])
def detect():
    data = request.json
    if 'image' not in data:
        return jsonify({'error': 'No image provided'}), 400
    
    img_data = data['image']
    confidence_thresh = float(data.get('confidence', 0.35))
    cv_mode = data.get('cv_mode', 'standard')

    # Decode base64 image
    if ',' in img_data:
        img_data = img_data.split(',')[1]
        
    try:
        nparr = np.frombuffer(base64.b64decode(img_data), np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Image decode failed")
    except Exception as e:
        return jsonify({'error': f'Invalid image data: {str(e)}'}), 400
    
    start_time = time.time()
    
    # Face detection for activation
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.3, minNeighbors=5, minSize=(30, 30))
    
    is_facing_camera = len(faces) > 0
    boxes = []
    final_img = img.copy()
    
    if is_facing_camera:
        # If activated, run YOLO
        if cv_mode == 'tracking':
            results = model.track(img, persist=True, conf=confidence_thresh)
        else:
            results = model(img, conf=confidence_thresh)
        
        # Process detections
        for r in results:
            if r.boxes:
                for box in r.boxes:
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    cls = r.names[int(box.cls[0])]
                    conf = box.conf[0].item()
                    obj_id = int(box.id[0]) if box.is_track and box.id is not None else None
                    boxes.append({
                        "class": cls, 
                        "confidence": round(conf, 2), 
                        "bbox": [int(x1), int(y1), int(x2), int(y2)],
                        "id": obj_id
                    })
                
        # Apply Filters based on mode
        if cv_mode == 'blur_bg' and results:
            background_blur = cv2.GaussianBlur(img, (51, 51), 0)
            mask = np.zeros(img.shape[:2], dtype=np.uint8)
            for r in results:
                for box in r.boxes:
                    x1, y1, x2, y2 = [int(v) for v in box.xyxy[0]]
                    mask[y1:y2, x1:x2] = 255
            
            mask_inv = cv2.bitwise_not(mask)
            bg = cv2.bitwise_and(background_blur, background_blur, mask=mask_inv)
            fg = cv2.bitwise_and(img, img, mask=mask)
            final_img = cv2.add(bg, fg)
            final_img = results[0].plot(img=final_img)
            
        elif cv_mode == 'edges' and results:
            edges = cv2.Canny(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), 100, 200)
            final_img = cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
            final_img = results[0].plot(img=final_img)
            
        else:
            # Standard Plotting
            if results:
                final_img = results[0].plot()
            
        # Draw "Active" HUD
        cv2.putText(final_img, "AI STATUS: ACTIVE", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 0), 2)
        # Highlight faces briefly in blue
        for (x, y, w, h) in faces:
            cv2.rectangle(final_img, (x, y), (x+w, y+h), (255, 100, 0), 2)

    else:
        # Standby mode
        overlay = final_img.copy()
        cv2.rectangle(overlay, (0, 0), (final_img.shape[1], final_img.shape[0]), (0, 0, 0), -1)
        final_img = cv2.addWeighted(overlay, 0.6, final_img, 0.4, 0)
        cv2.putText(final_img, "SYSTEM STANDBY", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 255), 2)
        cv2.putText(final_img, "PLEASE FACE CAMERA TO ACTIVATE", (20, 70), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    inference_time = round((time.time() - start_time) * 1000, 2)

    # Encode back to base64
    _, buffer = cv2.imencode('.jpg', final_img, [cv2.IMWRITE_JPEG_QUALITY, 80])
    img_base64 = "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')
    
    print(f"Frame Processed: Mode={cv_mode}, Detected={len(boxes)}, Active={is_facing_camera}, Time={inference_time}ms")
    
    return jsonify({
        'detections': boxes, 
        'processed_image': img_base64, 
        'inference_ms': inference_time,
        'active': is_facing_camera
    })

if __name__ == '__main__':
    app.run(port=5001, debug=False, threaded=True)
