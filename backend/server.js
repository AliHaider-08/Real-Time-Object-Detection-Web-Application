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
    const { image } = req.body;
    if (!image) {
        return res.status(400).json({ error: 'No image provided' });
    }

    try {
        // Forward image to the Python Flask YOLO microservice
        const response = await axios.post('http://localhost:5001/detect', { image });

        const { detections, processed_image } = response.data;

        /* 
        // Store detection log to MongoDB if needed
        if (detections && detections.length > 0) {
            const detectedClasses = detections.map(d => d.class);
            const newLog = new Detection({ objects: detectedClasses, confidenceMetrics: detections });
            await newLog.save();
        }
        */

        res.json({ detections, processed_image });

    } catch (error) {
        console.error("Error communicating with YOLO Server:", error.message);
        res.status(500).json({ error: "Object detection failed on AI server" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
