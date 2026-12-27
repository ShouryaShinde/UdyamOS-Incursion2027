FROM ccr-2vdh3abv-pub.cnc.bj.baidubce.com/paddlepaddle/paddleocr-vl:paddleocr3.8-nvidia-gpu

WORKDIR /home/paddleocr

USER root
RUN python -m pip install --no-cache-dir python-multipart==0.0.32

COPY --chown=paddleocr:paddleocr main.py /home/paddleocr/main.py

USER paddleocr

EXPOSE 8000

CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
