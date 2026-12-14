// AI Divisions Workspace: Make-style left vertical navigation rail + full-page manager for Marketing AI & Social Auto.
export default function MarketingDrawer() {
  return (
    <aside className="drawer drawer--wide mkt-drawer" id="dr-mkt" hidden aria-label="Phòng ban AI">
      <div className="mkt-shell">
        <nav className="mkt-rail" aria-label="Điều hướng phòng ban AI">
          <div className="mkt-rail-brand">
            <span className="mkt-rail-mark">AI</span>
            <div className="mkt-rail-brand-txt">
              <b>My Office</b>
              <small>Quản lý phòng ban</small>
            </div>
          </div>
          <div className="mkt-rail-group" id="mkt-divs" role="tablist" aria-label="Danh sách phòng ban"></div>
          <div className="mkt-rail-sep" aria-hidden="true"></div>
          <div className="mkt-rail-group mkt-rail-scroll" id="mkt-tabs" role="tablist" aria-label="Mục quản lý theo phòng ban"></div>
          <div className="mkt-rail-sep" aria-hidden="true"></div>
          <div className="mkt-rail-group" id="mkt-sys-tabs" role="tablist" aria-label="Dữ liệu & Cài đặt chung"></div>
        </nav>

        <div className="mkt-stage">
          <header className="dr-head">
            <div className="dr-title">
              <h2 id="mkt-view-title">Phòng ban AI</h2>
              <p id="mkt-sub">Phòng Marketing AI · Phòng Tự Đăng Bài · Kho dữ liệu chung</p>
            </div>
            <div className="mkt-head-acts">
              <button className="btn btn--sm mkt-ic-btn" id="mkt-expand" type="button" title="Chuyển chế độ Toàn màn hình / Cửa sổ gọn">
                <span data-icon="panel"></span>
                <span>Cửa sổ gọn</span>
              </button>
              <button className="btn btn--sm mkt-ic-btn" type="button" data-close aria-label="Quay lại văn phòng 3D">
                <span data-icon="back"></span>
                <span>Văn phòng 3D</span>
              </button>
            </div>
          </header>

          <div className="dr-body mkt-body" id="mkt-body"></div>
        </div>
      </div>
    </aside>
  );
}
