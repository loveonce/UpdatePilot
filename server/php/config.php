<?php
/**
 * UpdatePilot Live Catalog Database Configuration
 * Match these keys with config/brand-config.json -> liveCatalog.readKey & writeKey
 */
return [
    'read_key' => getenv('CATALOG_READ_KEY') ?: 'up-live-read-v1',
    'write_key' => getenv('CATALOG_WRITE_KEY') ?: 'up-live-write-v1',
    'db_file' => __DIR__ . '/data/live-catalog-db.json',
    'max_body_bytes' => 4 * 1024 * 1024,
];
