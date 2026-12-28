// TypeScript 결과와 비교하려고 만든 작은 프로그램.
// 표준 입력으로 float32 샘플 N개를 받아 표준 출력으로 float64 파워 N/2+1개를 쓴다.
#include "fft.hpp"

#include <cstdio>
#include <cstdlib>
#include <vector>

int main(int argc, char** argv) {
  const int size = argc == 2 ? std::atoi(argv[1]) : 0;
  if (size < 4) return 2;

  std::vector<float> samples(static_cast<std::size_t>(size));
  std::vector<double> power(static_cast<std::size_t>(size) / 2 + 1);
  if (std::fread(samples.data(), sizeof(float), samples.size(), stdin) != samples.size()) return 2;
  if (qd_power_spectrum(samples.data(), size, power.data()) != 1) return 2;
  return std::fwrite(power.data(), sizeof(double), power.size(), stdout) == power.size() ? 0 : 1;
}
