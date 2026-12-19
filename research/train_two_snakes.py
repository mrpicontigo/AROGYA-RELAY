"""Exploratory two-species image classifier; run in Google Colab, never for care.

In a Colab cell: %run /content/train_two_snakes.py
Downloads CC0/CC-BY iNaturalist photos, tracks attribution, splits by observation,
and trains a MobileNetV2 classifier. Requires tensorflow, requests, pillow, numpy.
Outputs to /content/arogya_snake_research; no network credentials required.
"""
import csv
import io
import json
import os
import random
import time
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'output'
os.environ.setdefault('KERAS_HOME', str(ROOT / 'keras_cache'))
import numpy as np
import requests
import tensorflow as tf
from PIL import Image

SEED = 42
random.seed(SEED)
np.random.seed(SEED)
tf.random.set_seed(SEED)
CLASSES = ('Naja naja', 'Ptyas mucosa')
TAXON_IDS = {'Naja naja': 53492, 'Ptyas mucosa': 28868}
PER_CLASS = 100
MIN_PER_CLASS = 30
SIZE = 160
session = requests.Session()
session.headers.update({'User-Agent': 'ArogyaRelayResearchPrototype/1.0 (educational classifier)'})


def collect(species):
    records = []
    for page in range(1, 7):
        response = session.get('https://api.inaturalist.org/v1/observations', params={
            'taxon_id': TAXON_IDS[species], 'quality_grade': 'research', 'photos': 'true',
            'photo_license': 'cc0,cc-by', 'per_page': 100, 'page': page,
            'order_by': 'id', 'order': 'desc',
        }, timeout=30)
        response.raise_for_status()
        observations = response.json().get('results', [])
        if not observations:
            break
        for observation in observations:
            if observation.get('taxon', {}).get('name') != species:
                continue
            for photo in observation.get('photos', []):
                if photo.get('license_code') not in ('cc0', 'cc-by') or not photo.get('url'):
                    continue
                records.append({'observation_id': observation['id'], 'photo_id': photo['id'],
                    'url': photo['url'].replace('square.', 'medium.'),
                    'license': photo['license_code'], 'attribution': photo.get('attribution') or '',
                    'observation_url': observation.get('uri') or f"https://www.inaturalist.org/observations/{observation['id']}"})
                break  # one image per observation avoids leakage between splits
        if len(records) >= PER_CLASS * 2:
            break
        time.sleep(1)
    random.shuffle(records)
    return records


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    manifest = []
    for label, species in enumerate(CLASSES):
        accepted = []
        for record in collect(species):
            try:
                response = session.get(record['url'], timeout=20)
                response.raise_for_status()
                image = Image.open(io.BytesIO(response.content)).convert('RGB').resize((SIZE, SIZE))
                path = ROOT / 'images' / str(label) / f"{record['observation_id']}.jpg"
                path.parent.mkdir(parents=True, exist_ok=True)
                image.save(path, 'JPEG', quality=90)
                accepted.append({**record, 'species': species, 'label': label, 'path': str(path)})
                if len(accepted) >= PER_CLASS:
                    break
            except (requests.RequestException, OSError, ValueError):
                continue
        if len(accepted) < MIN_PER_CLASS:
            raise RuntimeError(f'Only {len(accepted)} licensed usable images for {species}; need at least {MIN_PER_CLASS}.')
        random.shuffle(accepted)
        train_end, val_end = int(len(accepted) * .7), int(len(accepted) * .85)
        for i, record in enumerate(accepted):
            record['split'] = 'train' if i < train_end else 'validation' if i < val_end else 'test'
        manifest.extend(accepted)
        print(f'{species}: {len(accepted)} separate observations')
    with (ROOT / 'manifest.csv').open('w', newline='', encoding='utf-8') as file:
        writer = csv.DictWriter(file, fieldnames=manifest[0].keys())
        writer.writeheader()
        writer.writerows(manifest)

    def dataset(split):
        rows = [r for r in manifest if r['split'] == split]
        paths, labels = [r['path'] for r in rows], [r['label'] for r in rows]
        data = tf.data.Dataset.from_tensor_slices((paths, labels))
        if split == 'train':
            data = data.shuffle(len(rows), seed=SEED, reshuffle_each_iteration=True)
        def load(path, label):
            image = tf.io.decode_jpeg(tf.io.read_file(path), channels=3)
            return tf.cast(image, tf.float32), label
        return data.map(load, num_parallel_calls=tf.data.AUTOTUNE).batch(16).prefetch(tf.data.AUTOTUNE)

    base = tf.keras.applications.MobileNetV2(input_shape=(SIZE, SIZE, 3), include_top=False, weights='imagenet')
    base.trainable = False
    inputs = tf.keras.Input((SIZE, SIZE, 3))
    x = tf.keras.layers.RandomFlip('horizontal')(inputs)
    x = tf.keras.applications.mobilenet_v2.preprocess_input(x)
    x = base(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    outputs = tf.keras.layers.Dense(2, activation='softmax')(x)
    model = tf.keras.Model(inputs, outputs)
    model.compile(optimizer='adam', loss='sparse_categorical_crossentropy', metrics=['accuracy'])
    model.fit(dataset('train'), validation_data=dataset('validation'), epochs=8,
              callbacks=[tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=2, restore_best_weights=True)])
    results = model.evaluate(dataset('test'), return_dict=True)
    labels = [r['label'] for r in manifest if r['split'] == 'test']
    predictions = np.argmax(model.predict(dataset('test')), axis=1).tolist()
    counts = Counter((actual, predicted) for actual, predicted in zip(labels, predictions))
    print('Held-out test metrics:', results)
    print('Confusion matrix (rows actual, columns predicted):', [[counts[(a, p)] for p in range(2)] for a in range(2)])
    print('WARNING: Two-class model cannot reliably detect unknown species or determine venom risk. Not for patient use.')
    model.save(ROOT / 'two_snake_experiment.keras')
    (ROOT / 'labels.json').write_text(json.dumps(CLASSES), encoding='utf-8')
    print(f'Model, labels and image attribution manifest saved in {ROOT}')


if __name__ == '__main__':
    main()
