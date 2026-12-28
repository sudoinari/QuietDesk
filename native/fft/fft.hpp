// QuietDesk FFT: 소리 한 조각에 어떤 높이의 소리가 얼마나 들어 있는지 계산한다.
// src/domain/signal/fft.ts와 같은 순서, 같은 식을 쓴다. 한쪽을 고치면 다른 쪽도 고친다.
#pragma once

#include <cstddef>
#include <vector>

namespace quietdesk {

/** 길이가 같은 조각을 계속 계산할 때 쓴다. 창과 삼각함수 표를 한 번만 만든다. */
class PowerSpectrum {
 public:
  /** size는 4 이상의 2의 거듭제곱이어야 한다. 아니면 std::invalid_argument를 던진다. */
  explicit PowerSpectrum(std::size_t size);

  /**
   * samples[size]를 읽어 power[size / 2 + 1]에 단측 파워 스펙트럼을 쓴다.
   * k번 칸의 주파수는 k * 샘플링 주파수 / size이고, 모든 칸의 합은 제곱 평균과 같은 크기다.
   */
  void compute(const float* samples, double* power);

 private:
  void transform();

  std::size_t size_;
  double scale_;
  std::vector<double> window_;
  std::vector<double> cos_;
  std::vector<double> sin_;
  std::vector<std::size_t> reversed_;
  std::vector<double> re_;
  std::vector<double> im_;
};

}  // namespace quietdesk

extern "C" {
/** WebAssembly에서도 부를 수 있는 C 형식 함수. 성공하면 1, 입력이 잘못되면 0이다. */
int qd_power_spectrum(const float* samples, int size, double* power);
}
