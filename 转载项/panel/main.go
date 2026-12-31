// ZXSLC SR7420 (中兴问天 BE7200 MAX) 监控面板
//
// 单文件 Go 服务：读取 /proc 与 /sys，输出 JSON 指标，并内嵌前端页面。
// 交叉编译：GOOS=linux GOARCH=arm GOARM=7 CGO_ENABLED=0 go build
package main

import (
	"bufio"
	"embed"
	"encoding/json"
	"flag"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

//go:embed web
var webFS embed.FS

// ---------- 数据结构 ----------

type Iface struct {
	Name   string  `json:"name"`
	Rx     uint64  `json:"rx"`
	Tx     uint64  `json:"tx"`
	RxRate float64 `json:"rx_rate"`
	TxRate float64 `json:"tx_rate"`
	State  string  `json:"state"`
}

type MemInfo struct {
	Total     uint64  `json:"total"`
	Free      uint64  `json:"free"`
	Available uint64  `json:"available"`
	Buffers   uint64  `json:"buffers"`
	Cached    uint64  `json:"cached"`
	Used      uint64  `json:"used"`
	Percent   float64 `json:"percent"`
}

type Disk struct {
	Mount string  `json:"mount"`
	Total uint64  `json:"total"`
	Used  uint64  `json:"used"`
	Avail uint64  `json:"avail"`
	Pct   float64 `json:"pct"`
	RO    bool    `json:"ro"`
}

type Client struct {
	IP   string `json:"ip"`
	MAC  string `json:"mac"`
	Iface string `json:"iface"`
}

type Service struct {
	Name      string `json:"name"`
	Port      int    `json:"port"`
	Listening bool   `json:"listening"`
}

type Latency struct {
	Target string  `json:"target"`
	MS     float64 `json:"ms"`
	OK     bool    `json:"ok"`
}

type Snapshot struct {
	Time    string    `json:"time"`
	Host    string    `json:"host"`
	Model   string    `json:"model"`
	Product string    `json:"product"`
	Kernel  string    `json:"kernel"`
	Arch    string    `json:"arch"`
	Uptime  float64   `json:"uptime"`
	Load    []float64 `json:"load"`
	Cores   int       `json:"cores"`
	Procs   string    `json:"procs"`
	CPU     float64   `json:"cpu"`
	PerCore []float64 `json:"per_core"`
	Mem     MemInfo   `json:"mem"`
	Ifaces  []Iface   `json:"ifaces"`
	WAN     Iface     `json:"wan"`
	LAN     Iface     `json:"lan"`
	Disks   []Disk    `json:"disks"`
	Clients []Client  `json:"clients"`
	Services []Service `json:"services"`
	Latency  []Latency `json:"latency"`
}

type cpuTimes struct {
	total, idle uint64
}

var (
	mu         sync.RWMutex
	snapshot   Snapshot
	lastCPU    map[string]cpuTimes
	lastIfaces map[string]Iface
	lastNetAt  time.Time
	latMu      sync.RWMutex
	latency    []Latency
)

// ---------- /proc 解析 ----------

func readFile(path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return string(b)
}

func parseCPU() (map[string]cpuTimes, int) {
	out := map[string]cpuTimes{}
	cores := 0
	f, err := os.Open("/proc/stat")
	if err != nil {
		return out, cores
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := sc.Text()
		if !strings.HasPrefix(line, "cpu") {
			break
		}
		fields := strings.Fields(line)
		if len(fields) < 8 {
			continue
		}
		var vals []uint64
		for _, v := range fields[1:] {
			n, _ := strconv.ParseUint(v, 10, 64)
			vals = append(vals, n)
		}
		var total uint64
		for _, v := range vals {
			total += v
		}
		idle := vals[3]
		if len(vals) > 4 {
			idle += vals[4]
		}
		if fields[0] != "cpu" {
			cores++
		}
		out[fields[0]] = cpuTimes{total: total, idle: idle}
	}
	return out, cores
}

func cpuPercent(prev, cur cpuTimes) float64 {
	if cur.total <= prev.total {
		return 0
	}
	dt := float64(cur.total - prev.total)
	di := float64(cur.idle - prev.idle)
	if dt <= 0 {
		return 0
	}
	p := (1 - di/dt) * 100
	if p < 0 {
		p = 0
	}
	if p > 100 {
		p = 100
	}
	return p
}

func parseMem() MemInfo {
	m := MemInfo{}
	vals := map[string]uint64{}
	sc := bufio.NewScanner(strings.NewReader(readFile("/proc/meminfo")))
	for sc.Scan() {
		parts := strings.Fields(sc.Text())
		if len(parts) < 2 {
			continue
		}
		key := strings.TrimSuffix(parts[0], ":")
		n, _ := strconv.ParseUint(parts[1], 10, 64)
		vals[key] = n * 1024
	}
	m.Total = vals["MemTotal"]
	m.Free = vals["MemFree"]
	m.Available = vals["MemAvailable"]
	m.Buffers = vals["Buffers"]
	m.Cached = vals["Cached"] + vals["SReclaimable"]
	if m.Available == 0 {
		m.Available = m.Free + m.Buffers + m.Cached
	}
	if m.Total > m.Available {
		m.Used = m.Total - m.Available
	}
	if m.Total > 0 {
		m.Percent = float64(m.Used) / float64(m.Total) * 100
	}
	return m
}

func parseNetDev() map[string]Iface {
	out := map[string]Iface{}
	sc := bufio.NewScanner(strings.NewReader(readFile("/proc/net/dev")))
	for sc.Scan() {
		line := sc.Text()
		idx := strings.Index(line, ":")
		if idx < 0 {
			continue
		}
		name := strings.TrimSpace(line[:idx])
		fields := strings.Fields(line[idx+1:])
		if len(fields) < 9 {
			continue
		}
		rx, _ := strconv.ParseUint(fields[0], 10, 64)
		tx, _ := strconv.ParseUint(fields[8], 10, 64)
		state := "down"
		if s := readFile("/sys/class/net/" + name + "/operstate"); s != "" {
			state = strings.TrimSpace(s)
		}
		out[name] = Iface{Name: name, Rx: rx, Tx: tx, State: state}
	}
	return out
}

var ifaceOrder = []string{"nbif0", "br0", "eth0", "eth1", "eth2", "pon", "wlan0", "wlan1",
	"wlan2", "wlan3", "wlan4", "wlan5", "wlan6", "wlan7", "wifi0", "sw"}

func parseDisks() []Disk {
	mounts := []string{"/", "/Plugin", "/usercfg", "/tmp", "/status", "/wlan"}
	roSet := map[string]bool{}
	for _, line := range strings.Split(readFile("/proc/mounts"), "\n") {
		f := strings.Fields(line)
		if len(f) >= 4 && strings.Contains(","+f[3]+",", ",ro,") {
			roSet[f[1]] = true
		}
	}
	var out []Disk
	for _, m := range mounts {
		var st syscall.Statfs_t
		if err := syscall.Statfs(m, &st); err != nil {
			continue
		}
		total := st.Blocks * uint64(st.Bsize)
		avail := st.Bavail * uint64(st.Bsize)
		if total == 0 {
			continue
		}
		used := (st.Blocks - st.Bfree) * uint64(st.Bsize)
		out = append(out, Disk{Mount: m, Total: total, Used: used, Avail: avail,
			Pct: float64(used) / float64(total) * 100, RO: roSet[m]})
	}
	return out
}

func parseClients() []Client {
	var out []Client
	sc := bufio.NewScanner(strings.NewReader(readFile("/proc/net/arp")))
	first := true
	for sc.Scan() {
		if first {
			first = false
			continue
		}
		f := strings.Fields(sc.Text())
		if len(f) < 6 {
			continue
		}
		flags, _ := strconv.ParseUint(strings.TrimPrefix(f[2], "0x"), 16, 32)
		mac := f[3]
		if flags&0x2 == 0 || mac == "00:00:00:00:00:00" {
			continue
		}
		if f[5] != "br0" { // 只统计 LAN 侧终端，WAN 邻居不算“在线终端”
			continue
		}
		out = append(out, Client{IP: f[0], MAC: mac, Iface: f[5]})
	}
	sort.Slice(out, func(i, j int) bool { return ipLess(out[i].IP, out[j].IP) })
	return out
}

func ipLess(a, b string) bool {
	pa := strings.Split(a, ".")
	pb := strings.Split(b, ".")
	for i := 0; i < 4 && i < len(pa) && i < len(pb); i++ {
		na, _ := strconv.Atoi(pa[i])
		nb, _ := strconv.Atoi(pb[i])
		if na != nb {
			return na < nb
		}
	}
	return a < b
}

// 解析 /proc/net/tcp 的 LISTEN 状态（st == 0A），避免主动连接产生日志
func listeningPorts() map[int]bool {
	out := map[int]bool{}
	for _, p := range []string{"/proc/net/tcp", "/proc/net/tcp6"} {
		sc := bufio.NewScanner(strings.NewReader(readFile(p)))
		first := true
		for sc.Scan() {
			if first {
				first = false
				continue
			}
			f := strings.Fields(sc.Text())
			if len(f) < 4 {
				continue
			}
			if f[3] != "0A" {
				continue
			}
			if idx := strings.Index(f[1], ":"); idx >= 0 {
				if port, err := strconv.ParseInt(f[1][idx+1:], 16, 32); err == nil {
					out[int(port)] = true
				}
			}
		}
	}
	return out
}

var serviceDefs = []struct {
	Name string
	Port int
}{
	{"Web 管理", 80},
	{"SSH", 22},
	{"Telnet", 23},
	{"iperf3", 5201},
	{"LibreSpeed", 8088},
	{"监控面板", 8090},
}

func parseServices() []Service {
	ports := listeningPorts()
	var out []Service
	for _, d := range serviceDefs {
		out = append(out, Service{Name: d.Name, Port: d.Port, Listening: ports[d.Port]})
	}
	return out
}

func parseUptime() float64 {
	f := strings.Fields(readFile("/proc/uptime"))
	if len(f) == 0 {
		return 0
	}
	v, _ := strconv.ParseFloat(f[0], 64)
	return v
}

func parseLoad() []float64 {
	f := strings.Fields(readFile("/proc/loadavg"))
	out := make([]float64, 0, 3)
	for i := 0; i < 3 && i < len(f); i++ {
		v, _ := strconv.ParseFloat(f[i], 64)
		out = append(out, v)
	}
	for len(out) < 3 {
		out = append(out, 0)
	}
	return out
}

// /proc/loadavg 第 4 字段形如 "1/187"（运行中/总进程）
func procCount() string {
	f := strings.Fields(readFile("/proc/loadavg"))
	if len(f) >= 4 {
		return f[3]
	}
	return "—"
}

func hostModel() (string, string) {
	host, _ := os.Hostname()
	model := strings.TrimSpace(readFile("/tmp/.panel-model"))
	if model == "" {
		model = "ZXSLC SR7420"
	}
	return host, model
}

// ---------- 采集循环 ----------

func collect() {
	cpuNow, cores := parseCPU()
	now := time.Now()

	var total float64
	perCore := make([]float64, 0, cores)
	for name, cur := range cpuNow {
		if name == "cpu" {
			continue
		}
		if prev, ok := lastCPU[name]; ok {
			perCore = append(perCore, cpuPercent(prev, cur))
		}
		if prev, ok := lastCPU[name]; ok {
			total += cpuPercent(prev, cur)
		}
	}
	corePct := 0.0
	if cores > 0 {
		corePct = total / float64(cores)
	}
	// 整体 cpu 行更准确
	if prev, ok := lastCPU["cpu"]; ok {
		if cur, ok2 := cpuNow["cpu"]; ok2 {
			corePct = cpuPercent(prev, cur)
		}
	}
	lastCPU = cpuNow

	netNow := parseNetDev()
	elapsed := now.Sub(lastNetAt).Seconds()
	ifaces := make([]Iface, 0, len(netNow))
	for name, cur := range netNow {
		if name == "lo" {
			continue
		}
		if prev, ok := lastIfaces[name]; ok && elapsed > 0 {
			if cur.Rx >= prev.Rx {
				cur.RxRate = float64(cur.Rx-prev.Rx) / elapsed
			}
			if cur.Tx >= prev.Tx {
				cur.TxRate = float64(cur.Tx-prev.Tx) / elapsed
			}
		}
		ifaces = append(ifaces, cur)
	}
	sort.Slice(ifaces, func(i, j int) bool {
		return orderOf(ifaces[i].Name) < orderOf(ifaces[j].Name)
	})
	lastIfaces = netNow
	lastNetAt = now

	var wan, lan Iface
	for _, i := range ifaces {
		switch i.Name {
		case "nbif0":
			wan = i
		case "br0":
			lan = i
		}
	}
	if wan.Name == "" {
		for _, i := range ifaces {
			if i.Name == "eth0" {
				wan = i
			}
		}
	}

	host, model := hostModel()
	latMu.RLock()
	lat := append([]Latency(nil), latency...)
	latMu.RUnlock()

	snap := Snapshot{
		Time:     now.Format("2006-01-02 15:04:05"),
		Host:     host,
		Model:    model,
		Product:  "中兴问天 BE7200 MAX",
		Kernel:   strings.TrimSpace(readFile("/proc/sys/kernel/osrelease")),
		Arch:     "ARMv8 (32-bit userland)",
		Uptime:   parseUptime(),
		Load:     parseLoad(),
		Cores:    cores,
		Procs:    procCount(),
		CPU:      corePct,
		PerCore:  perCore,
		Mem:      parseMem(),
		Ifaces:   ifaces,
		WAN:      wan,
		LAN:      lan,
		Disks:    parseDisks(),
		Clients:  parseClients(),
		Services: parseServices(),
		Latency:  lat,
	}
	mu.Lock()
	snapshot = snap
	mu.Unlock()
}

func orderOf(name string) int {
	for i, n := range ifaceOrder {
		if n == name {
			return i
		}
	}
	return 100
}

func probeLatency() {
	targets := []string{"223.5.5.5:53", "114.114.114.114:53", "119.29.29.29:53",
		"1.1.1.1:53", "8.8.8.8:53", "192.168.10.1:80"}
	var out []Latency
	for _, t := range targets {
		start := time.Now()
		conn, err := net.DialTimeout("tcp", t, 1200*time.Millisecond)
		ms := float64(time.Since(start).Microseconds()) / 1000.0
		if err != nil {
			out = append(out, Latency{Target: strings.Split(t, ":")[0], MS: 0, OK: false})
			continue
		}
		conn.Close()
		out = append(out, Latency{Target: strings.Split(t, ":")[0], MS: ms, OK: true})
	}
	latMu.Lock()
	latency = out
	latMu.Unlock()
}

func ticker(d time.Duration) {
	for range time.Tick(d) {
		collect()
	}
}

// ---------- HTTP ----------

func metricsHandler(w http.ResponseWriter, r *http.Request) {
	mu.RLock()
	snap := snapshot
	mu.RUnlock()
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(snap)
}

func main() {
	addr := flag.String("addr", "192.168.5.1:8090", "监听地址")
	flag.Parse()

	lastCPU = map[string]cpuTimes{}
	lastIfaces = map[string]Iface{}
	lastNetAt = time.Now()
	collect()
	time.Sleep(120 * time.Millisecond)
	collect()

	go ticker(time.Second)
	go func() {
		probeLatency()
		for range time.Tick(5 * time.Second) {
			probeLatency()
		}
	}()

	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		log.Fatal(err)
	}
	files := http.FileServer(http.FS(sub))
	http.HandleFunc("/api/metrics", metricsHandler)
	http.Handle("/", files)

	log.Printf("panel listening on %s", *addr)
	srv := &http.Server{Addr: *addr, ReadHeaderTimeout: 5 * time.Second}
	if err := srv.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
