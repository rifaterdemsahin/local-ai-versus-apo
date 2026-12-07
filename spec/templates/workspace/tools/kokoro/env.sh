#!/usr/bin/env bash
# Shared settings. Everything big (VM disk, images, model, Python env) lives on the Samsung drive.
export K=/Volumes/Samsung/Kokoro-TTS
export LIMA_HOME=$K/lima
export COLIMA_HOME=$K/colima
export DOCKER_HOST=unix://$K/colima/default/docker.sock
export DOCKER_CONFIG=$K/docker-config   # avoids the Docker Desktop credential helper
export HF_HOME=$K/hf-cache
export PATH=/opt/homebrew/bin:$PATH
