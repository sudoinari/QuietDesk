// C++ FFT 단위 검증. 하나라도 틀리면 1을 돌려주며 끝난다. (fft.test.ts가 g++로 빌드해 실행한다.)
#include "fft.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <numeric>
#include <random>
#include <vector>

namespace {
constexpr double kPi = 3.14159265358979323846;
int failures = 0;

void check(bool passed, const char* name) {
  std::printf("%s %s\n", passed ? "ok  " : "FAIL", name);
  if (!passed) ++failures;
}

bool near(double actual, double expected, double tolerance) { return std::abs(actual - expected) <= tolerance; }

/** 조각 안에 cycles번 흔들리는 사인파 */
std::vector<float> sine(std::size_t size, double cycles, double amplitude) {
  std::vector<float> samples(size);
  for (std::size_t n = 0; n < size; ++n) {
    const double angle = 2 * kPi * cycles * static_cast<double>(n) / static_cast<double>(size);
    samples[n] = static_cast<float>(amplitude * std::sin(angle));
  }
  return samples;
}

std::vector<double> spectrum(const std::vector<float>& samples) {
  std::vector<double> power(samples.size() / 2 + 1);
  quietdesk::PowerSpectrum(samples.size()).compute(samples.data(), power.data());
  return power;
}

/** 정의대로 하나씩 곱해 더한 느린 계산. FFT가 맞는지 비교하는 기준이다. */
std::vector<double> slowSpectrum(const std::vector<float>& samples) {
  const std::size_t size = samples.size();
  const double mean = std::accumulate(samples.begin(), samples.end(), 0.0) / static_cast<double>(size);
  double windowPower = 0;
  std::vector<double> x(size);
  for (std::size_t n = 0; n < size; ++n) {
    const double w = 0.5 - 0.5 * std::cos(2 * kPi * static_cast<double>(n) / static_cast<double>(size));
    windowPower += w * w;
    x[n] = (samples[n] - mean) * w;
  }
  std::vector<double> power(size / 2 + 1);
  for (std::size_t k = 0; k <= size / 2; ++k) {
    double re = 0;
    double im = 0;
    for (std::size_t n = 0; n < size; ++n) {
      const double angle = 2 * kPi * static_cast<double>((k * n) % size) / static_cast<double>(size);
      re += x[n] * std::cos(angle);
      im -= x[n] * std::sin(angle);
    }
    const double sides = (k == 0 || k == size / 2) ? 1 : 2;
    power[k] = sides * (re * re + im * im) / (static_cast<double>(size) * windowPower);
  }
  return power;
}
}  // namespace

int main() {
  {
    const auto power = spectrum(std::vector<float>(1024, 0.5F));
    check(*std::max_element(power.begin(), power.end()) < 1e-20, "DC only input becomes zero");
  }
  {
    // 진폭 1 사인파의 제곱 평균은 1/2이고, Hann 창에서는 가운데 1/3, 양옆 1/12씩 나뉜다.
    const auto power = spectrum(sine(1024, 100, 1));
    check(near(power[100], 1.0 / 3, 1e-7), "sine peak bin is 1/3");
    check(near(power[99], 1.0 / 12, 1e-7) && near(power[101], 1.0 / 12, 1e-7), "neighbour bins are 1/12");
    check(near(std::accumulate(power.begin(), power.end(), 0.0), 0.5, 1e-7), "bins add up to mean square");
  }
  {
    std::mt19937 random(7);
    std::uniform_real_distribution<float> uniform(-1, 1);
    std::vector<float> samples(256);
    for (float& sample : samples) sample = uniform(random);
    const auto fast = spectrum(samples);
    const auto slow = slowSpectrum(samples);
    double worst = 0;
    for (std::size_t k = 0; k < fast.size(); ++k) worst = std::max(worst, std::abs(fast[k] - slow[k]));
    check(worst < 1e-14, "FFT equals direct DFT");
  }
  {
    bool allWithinOneBin = true;
    for (const std::size_t size : {std::size_t{2048}, std::size_t{4096}, std::size_t{8192}}) {
      const double binHz = 48000.0 / static_cast<double>(size);
      for (const double hz : {100.0, 200.0, 300.0, 500.0, 1000.0}) {
        const auto power = spectrum(sine(size, hz / binHz, 0.5));
        const auto peak = std::max_element(power.begin(), power.end()) - power.begin();
        if (!near(static_cast<double>(peak) * binHz, hz, binHz)) allWithinOneBin = false;
      }
    }
    check(allWithinOneBin, "tone peaks are within one bin");
  }
  {
    const float samples[6] = {};
    double power[4] = {};
    check(qd_power_spectrum(samples, 6, power) == 0, "size 6 is rejected");
    check(qd_power_spectrum(samples, -4, power) == 0, "negative size is rejected");
    check(qd_power_spectrum(nullptr, 4, power) == 0, "missing input is rejected");
  }
  return failures == 0 ? 0 : 1;
}
