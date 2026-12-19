"""Local-only, nonclinical experimental model service. Never expose publicly."""
import base64
import binascii
import io
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image, UnidentifiedImageError

MODEL = Path(__file__).resolve().parent / 'output' / 'two_snake_experiment.keras'
model = tf.keras.models.load_model(MODEL, compile=False)
labels = ('Spectacled cobra (Naja naja)', 'Indian rat snake (Ptyas mucosa)')
allowed_origins = {'http://localhost:5173', 'http://127.0.0.1:5173'}
Image.MAX_IMAGE_PIXELS = 20_000_000


class Handler(BaseHTTPRequestHandler):
    def response(self, status, payload):
        data = json.dumps(payload).encode('utf-8')
        self.send_response(status)
        origin = self.headers.get('Origin')
        if origin in allowed_origins:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        if self.headers.get('Origin') not in allowed_origins:
            self.send_error(403)
            return
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Vary', 'Origin')
        self.end_headers()

    def do_POST(self):
        if self.path != '/predict' or self.headers.get('Origin') not in allowed_origins:
            self.response(403, {'error': 'Not allowed'})
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if size <= 0 or size > 8_000_000:
                self.response(413, {'error': 'Image is too large for the local demo.'})
                return
            data = json.loads(self.rfile.read(size))
            photo = data['image']
            prefix, encoded = photo.split(',', 1)
            if prefix not in ('data:image/jpeg;base64', 'data:image/png;base64', 'data:image/webp;base64'):
                raise ValueError('Unsupported image type')
            raw = base64.b64decode(encoded, validate=True)
            image = Image.open(io.BytesIO(raw))
            image = image.convert('RGB').resize((160, 160))
            prediction = model(np.expand_dims(np.asarray(image, dtype=np.float32), 0), training=False).numpy()[0]
            self.response(200, {'candidate': labels[int(np.argmax(prediction))]})
        except (KeyError, ValueError, TypeError, binascii.Error, UnidentifiedImageError, OSError, Image.DecompressionBombError):
            self.response(400, {'error': 'Use a valid JPEG, PNG, or WebP image.'})
        except Exception:
            self.response(500, {'error': 'Experimental model failed to process the photo.'})

    def log_message(self, _format, *_args):
        pass  # avoid logging image or request data


if __name__ == '__main__':
    print('Experimental model listening on http://127.0.0.1:8766 (local research only)', flush=True)
    HTTPServer(('127.0.0.1', 8766), Handler).serve_forever()
