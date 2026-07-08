from ultralytics import YOLO
model = YOLO("yolov8n.pt")

import torchvision.models as models
model2 = models.efficientnet_b0(pretrained=True)

print("Both models loaded successfully!")
