#include "fft.hpp"

#include <cmath>
#include <stdexcept>

namespace quietdesk {

namespace {
constexpr double kPi = 3.14159265358979323846;

bool isValidSize(std::size_t size) { return size >= 4 && (size & (size - 1)) == 0; }
}  // namespace

PowerSpectrum::PowerSpectrum(std::size_t size) : size_(size), scale_(0) {
  if (!isValidSize(size)) throw std::invalid_argument("size must be a power of two and at least 4");

  window_.resize(size);
  cos_.resize(size / 2);
  sin_.resize(size / 2);
  reversed_.assign(size, 0);
  re_.resize(size);
  im_.resize(size);

  // Hann 창: 조각의 양 끝을 0으로 줄여, 잘린 자리 때문에 생기는 가짜 주파수를 줄인다.
  double windowPower = 0;
  for (std::size_t n = 0; n < size; ++n) {
    window_[n] = 0.5 - 0.5 * std::cos(2 * kPi * static_cast<double>(n) / static_cast<double>(size));
    windowPower += window_[n] * window_[n];
  }
  // 창 때문에 줄어든 에너지를 되돌리는 배율이다.
  scale_ = 1 / (static_cast<double>(size) * windowPower);

  for (std::size_t k = 0; k < size / 2; ++k) {
    const double angle = 2 * kPi * static_cast<double>(k) / static_cast<double>(size);
    cos_[k] = std::cos(angle);
    sin_[k] = std::sin(angle);
  }

  // 번호의 이진수를 뒤집은 자리표. 예: 길이 8에서 1(001)은 4(100)로 간다.
  for (std::size_t n = 1; n < size; ++n) {
    reversed_[n] = (reversed_[n >> 1] >> 1) | ((n & 1) != 0 ? size >> 1 : 0);
  }
}

/** 길이 2, 4, 8, ... 순서로 작은 결과 두 개를 합쳐 큰 결과를 만든다. (radix-2 FFT) */
void PowerSpectrum::transform() {
  for (std::size_t length = 2; length <= size_; length <<= 1) {
    const std::size_t half = length / 2;
    const std::size_t step = size_ / length;
    for (std::size_t start = 0; start < size_; start += length) {
      for (std::size_t offset = 0; offset < half; ++offset) {
        const double c = cos_[offset * step];
        const double s = sin_[offset * step];
        const std::size_t a = start + offset;
        const std::size_t b = a + half;
        // 뒤쪽 값에 e^(-i각도)를 곱한 뒤 앞쪽 값에 더하고 뺀다.
        const double re = re_[b] * c + im_[b] * s;
        const double im = im_[b] * c - re_[b] * s;
        re_[b] = re_[a] - re;
        im_[b] = im_[a] - im;
        re_[a] += re;
        im_[a] += im;
      }
    }
  }
}

void PowerSpectrum::compute(const float* samples, double* power) {
  // DC 제거: 평균을 빼서 0Hz 성분이 낮은 소리를 가리지 않게 한다.
  double sum = 0;
  for (std::size_t n = 0; n < size_; ++n) sum += samples[n];
  const double mean = sum / static_cast<double>(size_);

  for (std::size_t n = 0; n < size_; ++n) {
    const std::size_t to = reversed_[n];
    re_[to] = (samples[n] - mean) * window_[n];
    im_[to] = 0;
  }
  transform();

  // 실수 신호는 뒤쪽 절반이 앞쪽의 거울상이다. 앞쪽만 남기고 두 배로 센다. (단측)
  const std::size_t last = size_ / 2;
  for (std::size_t k = 0; k <= last; ++k) {
    const double sides = (k == 0 || k == last) ? 1 : 2;
    power[k] = sides * (re_[k] * re_[k] + im_[k] * im_[k]) * scale_;
  }
}

}  // namespace quietdesk

int qd_power_spectrum(const float* samples, int size, double* power) {
  if (samples == nullptr || power == nullptr || size < 0) return 0;
  if (!quietdesk::isValidSize(static_cast<std::size_t>(size))) return 0;
  quietdesk::PowerSpectrum(static_cast<std::size_t>(size)).compute(samples, power);
  return 1;
}
