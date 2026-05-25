import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Simulated MongoDB Connection (Uncomment and replace URI with real MongoDB URI later)
/*
mongoose.connect('mongodb://localhost:27017/yolo-object-detection')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error(err));
*/

// Schema for tracking object detection logs
const DetectionSchema = new mongoose.Schema({
    objects: [String],
    timestamp: { type: Date, default: Date.now },
    confidenceMetrics: Object
});

const Detection = mongoose.model('Detection', DetectionSchema);

app.get('/', (req, res) => {
    res.send('YOLOv8 MERN Backend API is running');
});

// Endpoint to receive frames or return detections
app.post('/api/detect', async (req, res) => {
    const { image, confidence, cv_mode } = req.body;
    if (!image) {
        return res.status(400).json({ error: 'No image provided' });
    }

    try {
        const startTime = Date.now();
        // Forward image and confidence to the Python Flask YOLO microservice
        const response = await axios.post('http://localhost:5001/detect', {
            image,
            confidence: confidence || 0.25,
            cv_mode: cv_mode || 'standard'
        });

        const { detections, processed_image, inference_ms } = response.data;
        const total_latency = Date.now() - startTime;

        /* 
        // Store detection log to MongoDB if needed
        if (detections && detections.length > 0) {
            const detectedClasses = detections.map(d => d.class);
            const newLog = new Detection({ objects: detectedClasses, confidenceMetrics: detections });
            await newLog.save();
        }
        */

        res.json({ detections, processed_image, inference_ms, total_latency });

    } catch (error) {
        console.error("Error communicating with YOLO Server:", error.message);
        res.status(500).json({ error: "Object detection failed on AI server" });
    }
});

const startServer = (port) => {
    const server = app.listen(port, () => {
        console.log(`Express Backend running on http://localhost:${port}`);
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.warn(`Port ${port} is currently in use. Trying port ${port + 1}...`);
            startServer(port + 1);
        } else {
            console.error("Server error:", err);
        }
    });
};

startServer(PORT);
