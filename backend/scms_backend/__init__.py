# Supports pure-Python PyMySQL seamlessly alongside mysqlclient on environments where native C extensions are restricted.
try:
    import MySQLdb  # noqa: F401
except Exception:
    try:
        import pymysql

        pymysql.version_info = (2, 2, 1, "final", 0)
        pymysql.install_as_MySQLdb()
    except ImportError:
        pass
